import { Button } from "@/components/ui/button";
import { cn, fa } from "@/lib/utils";

export interface PeakChartProps {
  /** One value per label, drawn as a horizontal bar. */
  data: number[];
  /** Category names, one per value (a phase, a month, a gate). */
  labels: string[];
  /** Headline total. */
  value?: number;
  /** Unit drawn after the headline total. */
  valueSuffix?: string;
  /** What the bars count. */
  title: string;
  /** Small note under the plot. */
  caption?: string;
  /** Provenance line above the title. */
  updatedText?: string;
  /** Segmented options, right to left. */
  periods: string[];
  /** Selected option. */
  period: string;
  /** Accessible name of the option group. */
  periodLabel?: string;
  onPeriodChange?: (period: string) => void;
  className?: string;
}

/**
 * A categorical bar figure, one row per phase. It takes its colour from the
 * `--brand` token, its spacing from the 4px grid and its controls from the
 * shared `Button`, so the card reads as part of the page instead of a
 * screenshot pasted on top of it. Every number comes from the caller; the
 * component adds no sample data.
 */
export function PeakChart({
  data,
  labels,
  value,
  valueSuffix,
  title,
  caption,
  updatedText,
  periods,
  period,
  periodLabel = "بازهٔ نمودار",
  onPeriodChange,
  className,
}: PeakChartProps) {
  const total = value ?? data.reduce((sum, item) => sum + item, 0);
  const peak = Math.max(...data, 1);
  const peakLabel = labels[data.indexOf(peak)] ?? "";

  return (
    <figure
      data-peak-chart=""
      className={cn("m-0 rounded-overlay border border-border bg-background/55 p-4", className)}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          {updatedText && <p className="text-xs text-muted-foreground">{updatedText}</p>}
          <h3 className="mt-1 text-sm font-semibold leading-6">{title}</h3>
        </div>
        <p className="shrink-0 text-end">
          <span className="text-3xl font-semibold leading-8 tabular-nums">{fa(total)}</span>
          {valueSuffix && <span className="ms-1 text-xs text-muted-foreground">{valueSuffix}</span>}
        </p>
      </div>

      {periods.length > 1 && (
        <div role="group" aria-label={periodLabel} className="mt-4 grid grid-cols-2 gap-2">
          {periods.map((option) => {
            const active = option === period;
            return (
              <Button
                key={option}
                size="sm"
                variant={active ? "brand" : "outline"}
                aria-pressed={active}
                onClick={() => onPeriodChange?.(option)}
              >
                {option}
              </Button>
            );
          })}
        </div>
      )}

      <ul className="mt-4 space-y-2.5" aria-label={title}>
        {data.map((item, index) => (
          <li key={`${labels[index]}-${index}`} className="flex items-center gap-2">
            <span className="w-24 shrink-0 truncate text-xs text-muted-foreground">{labels[index]}</span>
            <span className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-secondary" aria-hidden="true">
              <span
                className="block h-full rounded-full bg-brand"
                style={{ width: item > 0 ? `${Math.max((item / peak) * 100, 2)}%` : "0%" }}
              />
            </span>
            <span className="w-10 shrink-0 text-end text-xs tabular-nums">{fa(item)}</span>
          </li>
        ))}
      </ul>

      <figcaption className="mt-3 space-y-1 text-xs text-muted-foreground">
        {caption && <span className="block">{caption}</span>}
        <span className="block">
          بیشترین مقدار: {fa(peak)} در «{peakLabel}»
        </span>
      </figcaption>
    </figure>
  );
}

export default PeakChart;
