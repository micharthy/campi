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
    box: "h-8 w-8 rounded-xl",
    icon: "h-4 w-4",
    text: "text-lg",
  },
  lg: {
    box: "h-10 w-10 rounded-xl",
    icon: "h-5 w-5",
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
  const textColor = variant === "dark" ? "text-white" : "text-zinc-950";
  const taglineColor = variant === "dark" ? "text-zinc-400" : "text-zinc-500";

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <span
        className={`inline-flex items-center justify-center bg-[#2563EB] text-white shadow-xs ${cfg.box}`}
        aria-hidden="true"
      >
        <Tent className={cfg.icon} strokeWidth={2.2} />
      </span>
      <span className="flex flex-col leading-none">
        <span className={`font-bold tracking-tight ${cfg.text} ${textColor}`}>
          Campi
        </span>
        {showTagline && (
          <span className={`mt-0.5 text-[11px] font-medium ${taglineColor}`}>
            Barcamp voting &amp; scheduling
          </span>
        )}
      </span>
    </span>
  );
}
