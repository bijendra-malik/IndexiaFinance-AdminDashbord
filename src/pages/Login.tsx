import { useState, type FormEvent, type KeyboardEvent } from "react";
import { useNavigate, Navigate, Link } from "react-router-dom";
import { Eye, EyeOff, ShieldCheck } from "lucide-react";
import { loginAdmin } from "../api/auth";
import { useAuth } from "../context/AuthContext";
import { getApiErrorMessage } from "../utils/apiError";
import { BRAND_GRADIENT } from "../constants/brand";
import logo from "../assets/main-logo.gif";

const APP_VERSION = "v1.2.0";

const Login = () => {
  const { isLoggedIn, login, dashboardPath } = useAuth();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isLoggedIn) {
    return <Navigate to={dashboardPath} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      // The backend accepts an email or an admin ID (`admin02`).
      const res = await loginAdmin({ email: identifier.trim(), password });
      login(res.token, res.admin);
      navigate(dashboardPath, { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to login. Please try again."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const trackCapsLock = (e: KeyboardEvent<HTMLInputElement>) => {
    setCapsLock(e.getModifierState("CapsLock"));
  };

  return (
    <div className="min-h-screen bg-[#f2f9fb] lg:grid lg:grid-cols-[1.05fr_1fr]">
      {/* ── Brand panel (desktop) ── */}
      <aside
        className="relative hidden overflow-hidden px-12 py-14 text-white lg:flex lg:flex-col lg:justify-between"
        style={{ background: BRAND_GRADIENT }}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-60"
          aria-hidden
          style={{
            backgroundImage: "radial-gradient(rgba(255,255,255,0.22) 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        />
        <div
          className="pointer-events-none absolute -bottom-28 -right-24 h-96 w-96 rounded-full bg-white/10 blur-2xl"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -left-16 top-24 h-64 w-64 rounded-full bg-white/10 blur-3xl"
          aria-hidden
        />

        <div className="relative inline-flex w-fit items-center rounded-2xl bg-white px-4 py-2.5 shadow-lg">
          <img src={logo} alt="Indexia Finance" className="h-9 w-auto" />
        </div>

        <div className="relative max-w-md">
          <h1 className="text-3xl font-semibold leading-tight">Admin Panel</h1>
          <p className="mt-3 text-sm leading-relaxed text-white/80">
            Manage loan applications, customers, franchises and your team from one
            secure workspace.
          </p>
        </div>

        <div className="relative flex items-center gap-2 text-xs text-white/70">
          <ShieldCheck size={15} />
          <span>Authorised staff only</span>
        </div>
      </aside>

      {/* ── Login card ── */}
      <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
        <div
          className="pointer-events-none absolute inset-0 opacity-70 lg:hidden"
          aria-hidden
          style={{
            backgroundImage: "radial-gradient(rgba(6,106,156,0.08) 1px, transparent 1px)",
            backgroundSize: "20px 20px",
          }}
        />
        <div className="relative w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-xl">
          <div style={{ height: "4px", background: "linear-gradient(90deg, #066a9c, #26ae90, #f2f231)" }} />
          <div className="p-8">
            <div className="mb-6 flex flex-col items-center text-center">
              <img src={logo} alt="Indexia Finance" className="mb-3 h-11 w-auto" />
              <h1 className="text-xl font-semibold" style={{ color: "rgb(0, 102, 153)" }}>
                Indexia Finance
              </h1>
              <p className="mt-0.5 text-sm text-slate-500">Admin Panel Login</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="login-identifier" className="mb-1 block text-sm font-medium text-slate-700">
                  Admin ID or Email
                </label>
                <input
                  id="login-identifier"
                  type="text"
                  required
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[rgba(0,102,153,0.4)]"
                  placeholder="admin01 or admin01@indexiafinance.com"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="mb-1 block text-sm font-medium text-slate-700">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyDown={trackCapsLock}
                    onKeyUp={trackCapsLock}
                    className="w-full rounded-md border border-slate-300 py-2 pl-3 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-[rgba(0,102,153,0.4)]"
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 transition hover:text-slate-600 focus:outline-none focus:ring-2 focus:ring-[rgba(0,102,153,0.3)]"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {capsLock && (
                  <p role="status" className="mt-1.5 text-xs font-medium text-amber-600">
                    Caps Lock is on.
                  </p>
                )}
                <div className="mt-1.5 flex justify-end">
                  <Link
                    to="/forgot-password"
                    className="text-xs font-medium hover:underline"
                    style={{ color: "rgb(0, 102, 153)" }}
                  >
                    Forgot password?
                  </Link>
                </div>
              </div>

              {error && (
                <p role="alert" className="text-sm text-red-600">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-md py-2.5 text-sm font-medium text-white transition hover:brightness-110 disabled:opacity-60"
                style={{ background: BRAND_GRADIENT }}
              >
                {isSubmitting ? "Signing in..." : "Sign In"}
              </button>

              <p className="text-center text-[11px] leading-relaxed text-slate-400">
                After 5 wrong attempts, login is blocked for 10 minutes.
              </p>
            </form>

            <div className="mt-6 flex items-center justify-between gap-2 border-t border-slate-100 pt-4 text-[11px] text-slate-400">
              <span>Need help? Contact IT</span>
              <span className="font-mono">{APP_VERSION}</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Login;
