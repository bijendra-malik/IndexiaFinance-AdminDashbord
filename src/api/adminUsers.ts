import axiosInstance from "./axiosInstance";
import type { LoanTypeSlug } from "../constants/loanTypes";
import type { ModuleKey } from "../constants/adminModules";
import { normalizePermissions, type AdminPermission } from "../constants/adminPermissions";

/**
 * Admin accounts managed by a super admin.
 *
 * The account list itself is backend data (`/admins`), and role / loan access /
 * module access / permissions server par save hote hain. Local access map sirf
 * fallback hai — backend na ho to bhi restriction is browser me lagti rahe.
 * See `docs/BACKEND_API.md` §1.1 for the contract the client calls.
 */

export type AdminRole = "super_admin" | "sub_admin" | "admin";

/** `"all"` means every loan product; otherwise the explicit allowed slugs. */
export type LoanAccess = "all" | LoanTypeSlug[];

/** Module access keys live in one place — see `constants/adminModules.ts`. */
export type { ModuleKey } from "../constants/adminModules";

/** `"all"` means every module; otherwise the explicit allowed modules. */
export type ModuleAccess = "all" | ModuleKey[];

export type DirectoryMode = "backend" | "local";

export interface ManagedAdmin {
  id: string;
  /** Sign-in handle, e.g. `admin01`. Accepted by the login form. */
  loginId: string;
  name: string;
  /** Backend login email — the only credential the API accepts. */
  email: string;
  role: AdminRole;
  loanAccess: LoanAccess;
  moduleAccess?: ModuleAccess;
  /** Sub-admin capabilities granted by a super admin; empty for regular admins. */
  permissions?: AdminPermission[];
  isActive: boolean;
  createdAt: string;
  lastLogin: string | null;
  /** Where this row is stored: the backend, or this browser. */
  storage: DirectoryMode;
}

export interface CreateAdminInput {
  loginId: string;
  name: string;
  email: string;
  password: string;
  role: AdminRole;
  loanAccess: LoanAccess;
  moduleAccess?: ModuleAccess;
  permissions?: AdminPermission[];
}

export interface ListAdminsResult {
  admins: ManagedAdmin[];
  mode: DirectoryMode;
  /** Regular admin seats a super admin may create (backend limit). */
  adminLimit: number;
  /** Set when the backend admin endpoints are not available yet. */
  warning?: string;
}

/** Fallback when the backend does not report its own limit. */
const DEFAULT_ADMIN_LIMIT = 25;

// ── Local storage keys ───────────────────────────────────────────────────────

const RECORDS_KEY = "loan_admin_team_v1";
const ACCESS_KEY = "loan_admin_access_v1";

interface AccessOverride {
  loginId?: string;
  name?: string;
  role: AdminRole;
  loanAccess: LoanAccess;
  moduleAccess?: ModuleAccess;
  permissions?: AdminPermission[];
  updatedAt: string;
}

const isLoanAccess = (value: unknown): value is LoanAccess =>
  value === "all" || Array.isArray(value);

const isModuleAccess = (value: unknown): value is ModuleAccess =>
  value === "all" || (Array.isArray(value) && value.every((v) => typeof v === "string"));

/**
 * Backend `role` string → the three roles the UI knows. `sub` is checked first:
 * "sub_admin" / "SubAdmin" must never be collapsed into a regular admin, warna
 * supervisor ko na review queue milegi na uske permissions.
 */
const normalizeRole = (value: unknown): AdminRole => {
  if (typeof value !== "string") return "admin";
  if (/sub/i.test(value)) return "sub_admin";
  if (/super/i.test(value)) return "super_admin";
  return "admin";
};

const newId = (): string => {
  try {
    return `local_${crypto.randomUUID()}`;
  } catch {
    return `local_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }
};

// ── Local records ────────────────────────────────────────────────────────────

const readJson = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
};

const writeJson = (key: string, value: unknown): void => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* quota / private mode — the session keeps working from memory */
  }
};

const toManaged = (raw: unknown, storage: DirectoryMode): ManagedAdmin | null => {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Record<string, unknown>;
  const email = typeof value.email === "string" ? value.email : "";
  const loginId =
    (typeof value.loginId === "string" && value.loginId) ||
    (typeof value.username === "string" && value.username) ||
    (email.includes("@") ? email.split("@")[0] : email);
  const id = String(value._id ?? value.id ?? "");
  if (!id || !email) return null;
  const access = value.loanAccess ?? value.loans;
  const moduleAcc = value.moduleAccess ?? value.modules;
  return {
    id,
    loginId,
    name: typeof value.name === "string" && value.name ? value.name : loginId,
    email,
    role: normalizeRole(value.role),
    loanAccess: isLoanAccess(access) ? access : "all",
    moduleAccess: isModuleAccess(moduleAcc) ? moduleAcc : undefined,
    permissions: normalizePermissions(value.permissions ?? value.capabilities),
    isActive: value.isActive !== false,
    createdAt: typeof value.createdAt === "string" ? value.createdAt : "",
    lastLogin: typeof value.lastLogin === "string" ? value.lastLogin : null,
    storage,
  };
};

const readLocalRecords = (): ManagedAdmin[] => {
  const rows = readJson<unknown[]>(RECORDS_KEY, []);
  return rows
    .map((row) => toManaged(row, "local"))
    .filter((row): row is ManagedAdmin => row !== null);
};

const writeLocalRecords = (records: ManagedAdmin[]): void => writeJson(RECORDS_KEY, records);

// ── Access map (works for backend and local accounts alike) ──────────────────

const readOverrides = (): Record<string, AccessOverride> => {
  const raw = readJson<Record<string, AccessOverride>>(ACCESS_KEY, {});
  return raw && typeof raw === "object" ? raw : {};
};

const accessKey = (email: string): string => email.trim().toLowerCase();

const applyOverride = (admin: ManagedAdmin): ManagedAdmin => {
  const override = readOverrides()[accessKey(admin.email)];
  if (!override) return admin;
  return {
    ...admin,
    loginId: override.loginId || admin.loginId,
    name: override.name || admin.name,
    role: override.role ?? admin.role,
    loanAccess: override.loanAccess ?? admin.loanAccess,
    moduleAccess: override.moduleAccess ?? admin.moduleAccess,
    permissions: override.permissions ?? admin.permissions,
  };
};

/**
 * Persist the role + loan access a super admin assigned. Stored by email so it
 * also applies to an account that only exists on the backend.
 */
export const rememberAdminAccess = (admin: {
  email: string;
  loginId?: string;
  name?: string;
  role: AdminRole;
  loanAccess: LoanAccess;
  moduleAccess?: ModuleAccess;
  permissions?: AdminPermission[];
}): void => {
  const email = accessKey(admin.email);
  if (!email) return;
  const overrides = readOverrides();
  overrides[email] = {
    loginId: admin.loginId,
    name: admin.name,
    role: admin.role,
    loanAccess: admin.loanAccess,
    moduleAccess: admin.moduleAccess,
    permissions: admin.permissions,
    updatedAt: new Date().toISOString(),
  };
  writeJson(ACCESS_KEY, overrides);
};

/**
 * Register the signed-in super admin in the team directory. Without this the
 * default super admin (`admin01`) would have no table row, and the role would be
 * lost as soon as another admin exists.
 */
export const claimSuperAdminRecord = (admin: {
  email?: string;
  name?: string;
  loginId?: string;
}): void => {
  const email = accessKey(admin.email ?? "");
  if (!email) return;
  const loginId = admin.loginId?.trim() || email.split("@")[0];
  rememberAdminAccess({ 
    email, 
    loginId, 
    name: admin.name, 
    role: "super_admin", 
    loanAccess: "all", 
    moduleAccess: "all" 
  });

  const records = readLocalRecords();
  if (records.some((record) => accessKey(record.email) === email)) return;
  writeLocalRecords([
    ...records,
    {
      id: newId(),
      loginId,
      name: admin.name?.trim() || loginId,
      email,
      role: "super_admin",
      loanAccess: "all",
      moduleAccess: "all",
      isActive: true,
      createdAt: new Date().toISOString(),
      lastLogin: null,
      storage: "local",
    },
  ]);
};

/** Drop the stored role/loan access for an account (used when it is deleted). */
export const forgetAdminAccess = (email: string): void => {
  const overrides = readOverrides();
  const key = accessKey(email);
  if (!(key in overrides)) return;
  delete overrides[key];
  writeJson(ACCESS_KEY, overrides);
};

// ── Synchronous directory (used while signing in) ────────────────────────────

/**
 * Everything this browser knows about admin access: local account records plus
 * access entries for backend accounts that a super admin has edited. The auth
 * provider resolves the signed-in admin against this list, so restrictions apply
 * immediately without waiting for a network round-trip.
 */
export const readManagedAdmins = (): ManagedAdmin[] => {
  const records = readLocalRecords().map(applyOverride);
  const seen = new Set(records.map((record) => accessKey(record.email)));
  const overrides = readOverrides();
  const extra: ManagedAdmin[] = Object.keys(overrides)
    .filter((email) => !seen.has(email))
    .map((email) => {
      const override = overrides[email];
      return {
        id: `access:${email}`,
        loginId: override.loginId || email.split("@")[0],
        name: override.name || email,
        email,
        role: override.role ?? "admin",
        loanAccess: override.loanAccess ?? "all",
        moduleAccess: override.moduleAccess,
        permissions: normalizePermissions(override.permissions),
        isActive: true,
        createdAt: override.updatedAt ?? "",
        lastLogin: null,
        storage: "local" as const,
      };
    });
  return [...records, ...extra];
};

// ── Backend transport ────────────────────────────────────────────────────────

/** The backend has no admin-management routes yet (404/405/501 or no server). */
const isMissingEndpoint = (error: unknown): boolean => {
  const response = (error as { response?: { status?: number } })?.response;
  if (!response) return true;
  return [404, 405, 501].includes(response.status ?? 0);
};

const isAuthError = (error: unknown): boolean => {
  const status = (error as { response?: { status?: number } })?.response?.status;
  return status === 401 || status === 403;
};

const backendMessage = (error: unknown): string => {
  const data = (error as { response?: { data?: { message?: string } } })?.response?.data;
  return data?.message ?? "";
};

const pickArray = (payload: unknown): unknown[] => {
  if (Array.isArray(payload)) return payload;
  const record = payload as Record<string, unknown> | null;
  for (const key of ["admins", "data", "users"]) {
    const value = record?.[key];
    if (Array.isArray(value)) return value;
  }
  return [];
};

const pickAdmin = (payload: unknown): unknown => {
  const record = payload as Record<string, unknown> | null;
  return record?.admin ?? record?.data ?? payload;
};

/**
 * Backend contract (`docs/BACKEND_API.md` §1.1) ab teen roles jaanta hai:
 * `super_admin | sub_admin | admin`. Sub admin ka scope (`loanAccess` ya
 * `moduleAccess`) aur `permissions` dono server par save hote hain, isliye
 * supervisor ka dashboard/login har device par same rehta hai.
 */
const toBackendRole = (role: AdminRole): "super_admin" | "sub_admin" | "admin" =>
  role === "super_admin" ? "super_admin" : role === "sub_admin" ? "sub_admin" : "admin";

const toBackendPayload = (input: Partial<CreateAdminInput>): Record<string, unknown> => {
  const payload: Record<string, unknown> = {};
  if (input.loginId !== undefined) payload.loginId = input.loginId;
  if (input.name !== undefined) payload.name = input.name;
  if (input.email !== undefined) payload.email = input.email;
  if (input.password !== undefined) payload.password = input.password;
  if (input.role !== undefined) payload.role = toBackendRole(input.role);
  if (input.loanAccess !== undefined) payload.loanAccess = input.loanAccess;
  if (input.moduleAccess !== undefined) payload.moduleAccess = input.moduleAccess;
  if (input.role === "sub_admin" && input.permissions !== undefined) {
    payload.permissions = input.permissions;
  }
  return payload;
};

export const listManagedAdmins = async (): Promise<ListAdminsResult> => {
  try {
    const response = await axiosInstance.get("/admins");
    const rows = pickArray(response.data?.admins ?? response.data);
    const admins = rows
      .map((row) => toManaged(row, "backend"))
      .filter((row): row is ManagedAdmin => row !== null)
      .map(applyOverride);
    const reportedLimit = response.data?.limits?.regularAdmins;
    return {
      admins,
      mode: "backend",
      adminLimit:
        typeof reportedLimit === "number" && Number.isFinite(reportedLimit)
          ? reportedLimit
          : DEFAULT_ADMIN_LIMIT,
    };
  } catch (error) {
    if (isAuthError(error) || !isMissingEndpoint(error)) throw error;
    return {
      admins: readLocalRecords().map(applyOverride),
      mode: "local",
      adminLimit: DEFAULT_ADMIN_LIMIT,
      warning: backendMessage(error),
    };
  }
};

export const createManagedAdmin = async (
  input: CreateAdminInput
): Promise<ManagedAdmin> => {
  try {
    const response = await axiosInstance.post("/admins", toBackendPayload(input));
    const parsed = toManaged(pickAdmin(response.data), "backend");
    if (!parsed) throw new Error("The backend created the admin but returned no record.");
    // Backend ab SubAdmin + permissions dono return karta hai; response hi
    // source of truth hai, isliye role ko dobara input se override nahi karte.
    const granted: ManagedAdmin = {
      ...parsed,
      loanAccess: input.loanAccess,
      moduleAccess: input.moduleAccess ?? parsed.moduleAccess,
      permissions: normalizePermissions(
        parsed.permissions?.length ? parsed.permissions : input.permissions
      ),
    };
    rememberAdminAccess(granted);
    return granted;
  } catch (error) {
    if (isAuthError(error) || !isMissingEndpoint(error)) throw error;
    const record: ManagedAdmin = {
      id: newId(),
      loginId: input.loginId,
      name: input.name,
      email: input.email,
      role: input.role,
      loanAccess: input.loanAccess,
      moduleAccess: input.moduleAccess,
      permissions: normalizePermissions(input.permissions),
      isActive: true,
      createdAt: new Date().toISOString(),
      lastLogin: null,
      storage: "local",
    };
    writeLocalRecords([...readLocalRecords(), record]);
    rememberAdminAccess(record);
    return record;
  }
};

export const updateManagedAdmin = async (
  id: string,
  patch: {
    name?: string;
    email?: string;
    role?: AdminRole;
    loanAccess?: LoanAccess;
    moduleAccess?: ModuleAccess;
    permissions?: AdminPermission[];
  }
): Promise<ManagedAdmin> => {
  const localRecords = readLocalRecords();
  const local = localRecords.find((record) => record.id === id);

  if (local) {
    const next: ManagedAdmin = { ...local, ...patch };
    writeLocalRecords(localRecords.map((record) => (record.id === id ? next : record)));
    rememberAdminAccess(next);
    return next;
  }

  // Contract me ab sub_admin + permissions dono hain; payload sirf known
  // fields bhejta hai warna strict backend PATCH reject kar deta hai.
  const backendPatch: Record<string, unknown> = {};
  if (patch.name !== undefined) backendPatch.name = patch.name;
  if (patch.email !== undefined) backendPatch.email = patch.email;
  if (patch.role !== undefined) backendPatch.role = toBackendRole(patch.role);
  if (patch.loanAccess !== undefined) backendPatch.loanAccess = patch.loanAccess;
  if (patch.moduleAccess !== undefined) backendPatch.moduleAccess = patch.moduleAccess;
  if (patch.permissions !== undefined) backendPatch.permissions = patch.permissions;

  const response = await axiosInstance.patch(`/admins/${encodeURIComponent(id)}`, backendPatch);
  const parsed = toManaged(pickAdmin(response.data), "backend");
  if (!parsed) throw new Error("The backend updated the admin but returned no record.");
  const granted: ManagedAdmin = {
    ...parsed,
    loanAccess: patch.loanAccess ?? parsed.loanAccess,
    moduleAccess: patch.moduleAccess ?? parsed.moduleAccess,
    permissions: normalizePermissions(
      patch.permissions ?? parsed.permissions ?? []
    ),
  };
  rememberAdminAccess(granted);
  return granted;
};

/**
 * Set a new password for an admin. `currentPassword` is the **signed-in super
 * admin's own password** — the backend verifies it before the new one is saved.
 */
export const resetManagedAdminPassword = async (
  id: string,
  password: string,
  currentPassword: string
): Promise<void> => {
  await axiosInstance.put(`/admins/${encodeURIComponent(id)}/password`, {
    password,
    currentPassword,
  });
};

export const deleteManagedAdmin = async (id: string): Promise<void> => {
  const localRecords = readLocalRecords();
  const local = localRecords.find((record) => record.id === id);

  if (local) {
    writeLocalRecords(localRecords.filter((record) => record.id !== id));
    forgetAdminAccess(local.email);
    return;
  }

  await axiosInstance.delete(`/admins/${encodeURIComponent(id)}`);
};
