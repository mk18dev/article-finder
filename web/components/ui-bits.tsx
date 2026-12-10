import * as React from "react";
import { cn, fa } from "@/lib/utils";
import { useCountUp } from "@/lib/use-count-up";
import type { GateStatus } from "@/lib/types";
import { Check, Minus, X } from "@/components/icons";

export function Ring({
  value,
  max = 100,
  size = 96,
  stroke = 8,
  tone = "brand",
  label,
  children,
}: {
  value: number;
  max?: number;
  size?: number;
  stroke?: number;
  tone?: "brand" | "success" | "warning" | "destructive";
  label?: string;
  children?: React.ReactNode;
}) {
  const safeMax = max || 1;
  const ratio = Math.max(0, Math.min(1, value / safeMax));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const reduced =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [animated, setAnimated] = React.useState(0);
  const shown = reduced ? ratio : animated;

  React.useEffect(() => {
    if (reduced) return;
    const frame = requestAnimationFrame(() => setAnimated(ratio));
    return () => cancelAnimationFrame(frame);
  }, [ratio, reduced]);

  const toneClass =
    tone === "success" ? "text-success" : tone === "warning" ? "text-warning" : tone === "destructive" ? "text-destructive" : "text-brand";

  return (
    <div className="relative inline-flex items-center justify-center" role="img" aria-label={label ?? `${fa(value)} از ${fa(max)}`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true" focusable="false">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} className="stroke-border" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          className={cn(toneClass, "transition-[stroke-dashoffset] duration-300 ease-out")}
          stroke="currentColor"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - shown)}
        />
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center text-center" aria-hidden="true">
        {children ?? (
          <span className="text-xl font-bold tabular-nums">
            {fa(Math.round(ratio * 100))}
            <span className="text-xs font-normal text-muted-foreground">٪</span>
          </span>
        )}
      </span>
    </div>
  );
}

export function Counter({ value }: { value: number }) {
  const current = useCountUp(value);
  return <>{fa(current)}</>;
}

export function StatusIcon({ status, className }: { status: GateStatus | "unknown"; className?: string }) {
  if (status === true) {
    return (
      <span className={cn("flex size-6 items-center justify-center rounded-full bg-success/15 text-success", className)}>
        <Check className="size-4" strokeWidth={2.5} />
      </span>
    );
  }
  if (status === false) {
    return (
      <span className={cn("flex size-6 items-center justify-center rounded-full bg-destructive/15 text-destructive", className)}>
        <X className="size-4" strokeWidth={2.5} />
      </span>
    );
  }
  return (
    <span className={cn("flex size-6 items-center justify-center rounded-full bg-warning/10 text-warning", className)}>
      {status === "unknown" ? <Minus className="size-4" strokeWidth={2.5} /> : <span className="text-xs font-bold">؟</span>}
    </span>
  );
}

export function StatusPill({ status }: { status: GateStatus | "unknown" }) {
  const map = {
    true: { text: "تأیید", className: "border-success/30 bg-success/10 text-success" },
    false: { text: "رد", className: "border-destructive/30 bg-destructive/10 text-destructive" },
    null: { text: "در انتظار", className: "border-warning/30 bg-warning/10 text-warning" },
    unknown: { text: "بررسی‌نشده", className: "border-border bg-secondary text-muted-foreground" },
  } as const;
  const item = map[String(status) as keyof typeof map];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium", item.className)}>
      <span className="size-1.5 rounded-full bg-current" />
      {item.text}
    </span>
  );
}

export function MiniGates({ steps }: { steps: Record<string, GateStatus> }) {
  const keys = ["S1", "S2", "S3", "S4", "S5", "S6", "S7", "S8", "S9", "S10", "S11"];
  return (
    <div className="flex items-center gap-1" aria-hidden="true">
      {keys.map((key) => {
        const status = steps[key];
        return (
          <span
            key={key}
            title={key}
            className={cn(
              "h-4 w-1.5 rounded-full transition-colors",
              status === true ? "bg-success" : status === false ? "bg-destructive" : "bg-warning/40",
            )}
          />
        );
      })}
    </div>
  );
}

export function CopyButton({ text, label = "کپی" }: { text: string; label?: string }) {
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          /* clipboard may be blocked on http origins */
        }
      }}
      className="inline-flex min-h-11 items-center gap-1.5 rounded-control px-3 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
    >
      {label}
    </button>
  );
}

export function SectionTitle({
  kicker,
  title,
  description,
  action,
}: {
  kicker?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {kicker && <p className="mb-1 text-xs font-medium text-brand">{kicker}</p>}
        <h2 className="text-xl font-bold sm:text-2xl">{title}</h2>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}
