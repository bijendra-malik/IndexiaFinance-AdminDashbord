import { avatarGradient, initialsOf } from "../../utils/auditFormat";

const AVATAR_SIZES = {
  xs: "h-5 w-5 text-[9px]",
  sm: "h-7 w-7 text-[10px]",
  md: "h-8 w-8 text-[10px]",
  lg: "h-9 w-9 text-[11px]",
} as const;

/** Initials circle used across tables, update feeds and profile cards. */
export const UserAvatar = ({
  name,
  size = "md",
  gradient = true,
  background,
  className = "",
}: {
  name?: string;
  size?: keyof typeof AVATAR_SIZES;
  gradient?: boolean;
  /** Fixed background instead of the name-based gradient. */
  background?: string;
  className?: string;
}) => (
  <span
    className={`flex shrink-0 items-center justify-center rounded-full font-bold ${AVATAR_SIZES[size]} ${
      gradient || background ? "text-white shadow-sm" : "bg-slate-100 text-slate-600"
    } ${className}`}
    style={background ? { background } : gradient ? { background: avatarGradient(name ?? "") } : undefined}
    aria-hidden="true"
  >
    {initialsOf(name ?? "")}
  </span>
);
