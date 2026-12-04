import * as React from "react";
import { cn, faPercent } from "@/lib/utils";

export interface ProgressProps {
  value: number;
  max?: number;
  label?: React.ReactNode;
  /** نام دسترس‌پذیر نوار؛ اگر label متنی نباشد این را بده. */
  ariaLabel?: string;
  showValue?: boolean;
  size?: "sm" | "md";
  className?: string;
}

/** پیشرفت. از لبه‌ی شروع پر می‌شود و برچسب درصد با رقم فارسی است. */
export function Progress({ value, max = 100, label, ariaLabel, showValue, size = "md", className }: ProgressProps) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));
  const name = ariaLabel ?? (typeof label === "string" ? label : undefined);
  const reduced =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [animated, setAnimated] = React.useState(0);
  const width = reduced ? pct : animated;

  React.useEffect(() => {
    if (reduced) return;
    const frame = requestAnimationFrame(() => setAnimated(pct));
    return () => cancelAnimationFrame(frame);
  }, [pct, reduced]);

  return (
    <div className={cn("space-y-1.5", className)}>
      {(label || showValue) && (
        <div className="flex items-center justify-between text-xs">
          <span>{label}</span>
          {showValue && <span className="text-muted-foreground tabular-nums">{faPercent(pct)}</span>}
        </div>
      )}
      <div
        role="progressbar"
        aria-label={name}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={max}
        className={cn("w-full overflow-hidden rounded-full bg-input", size === "sm" ? "h-1.5" : "h-2")}
      >
        <div className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out" style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}
