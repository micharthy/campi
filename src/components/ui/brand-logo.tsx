import { Tent } from "lucide-react";

interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  variant?: "light" | "dark";
  showTagline?: boolean;
  className?: string;
}

const SIZE_CONFIG = {
  sm: {
    box: "h-7 w-7 rounded-lg",
    icon: "h-4 w-4",
    text: "text-base",
  },
  md: {
    box: "h-9 w-9 rounded-xl",
    icon: "h-5 w-5",
    text: "text-lg",
  },
  lg: {
    box: "h-11 w-11 rounded-2xl",
    icon: "h-6 w-6",
    text: "text-2xl",
  },
} as const;

export function BrandLogo({
  size = "md",
  variant = "light",
  showTagline = false,
  className = "",
}: BrandLogoProps) {
  const cfg = SIZE_CONFIG[size];
  const textColor = variant === "dark" ? "text-white" : "text-slate-900";
  const taglineColor = variant === "dark" ? "text-slate-400" : "text-slate-500";

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <span
        className={`relative inline-flex items-center justify-center bg-gradient-to-br from-indigo-600 via-indigo-500 to-rose-500 text-white shadow-sm ring-1 ring-inset ring-white/20 ${cfg.box}`}
        aria-hidden="true"
      >
        <Tent className={cfg.icon} strokeWidth={2.2} />
      </span>
      <span className="flex flex-col leading-none">
        <span className={`font-extrabold tracking-tight ${cfg.text} ${textColor}`}>
          Campi
        </span>
        {showTagline && (
          <span className={`mt-0.5 text-[11px] font-medium ${taglineColor}`}>
            Barcamp Voting &amp; Scheduling
          </span>
        )}
      </span>
    </span>
  );
}
