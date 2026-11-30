import * as React from "react";
import { cn, faPercent } from "@/lib/utils";

export interface ProgressProps {
  value: number;
  max?: number;
  label?: React.ReactNode;
  showValue?: boolean;
  size?: "sm" | "md";
  className?: string;
}

/** پیشرفت. از لبه‌ی شروع پر می‌شود و برچسب درصد با رقم فارسی است. */
export function Progress({ value, max = 100, label, showValue, size = "md", className }: ProgressProps) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));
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
      <div role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} className={cn("w-full overflow-hidden rounded-[calc(var(--shape-control)*999)] bg-input", size === "sm" ? "h-1.5" : "h-2")}>
        <div className="h-full rounded-[calc(var(--shape-control)*999)] bg-primary transition-[width] duration-300 ease-out" style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}
