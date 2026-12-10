import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * The delay multiplier for each bar; the shape is a symmetric wave.
 *
 * The motion is CSS-only. An earlier version imported an animation runtime that
 * pulled 49 kB (gzip) into the splash and ran a spring loop on the main thread
 * while the page was booting. A keyframe on `transform` is handed to the
 * compositor instead, so the splash no longer competes with hydration.
 */
const SHAPE = [0, 1, 2, 3, 4, 3, 2, 1, 0];
const LOW = 8;
const HIGH = 24;
const TALL = HIGH;

export interface SymmetricWaveProps {
  /** Tailwind colour class for the bars; they inherit nothing by default. */
  barClassName?: string;
  /** One full wave every this many seconds; lower is calmer. */
  duration?: number;
  className?: string;
  /** Overrides the reduced-motion check; the caller can force a still wave. */
  still?: boolean;
}

/**
 * A row of bars that breathe in a symmetric wave. It decorates the boot
 * screen, so it is hidden from assistive tech: the progress value lives on
 * the wrapper that owns it. Under reduced motion the bars rest in the wave
 * profile instead of pulsing.
 */
export function SymmetricWave({
  barClassName = "bg-brand/80",
  duration = 1.2,
  className,
  still,
}: SymmetricWaveProps) {
  const style = {
    "--boot-wave-duration": `${duration}s`,
  } as React.CSSProperties;

  return (
    <div
      className={cn("boot-wave mb-1 flex h-10 items-center justify-center gap-1.5", className)}
      style={style}
      data-testid="boot-wave"
      aria-hidden="true"
    >
      {SHAPE.map((step, index) => {
        const rest = (LOW + step * 4) / TALL;
        return (
          <span
            key={index}
            data-testid="boot-wave-bar"
            className={cn("boot-wave-bar w-1.5 rounded-full", barClassName, still && "boot-wave-bar--still")}
            style={
              {
                "--boot-wave-delay": `${(step * 0.09).toFixed(2)}s`,
                "--boot-wave-rest": String(rest),
              } as React.CSSProperties
            }
          />
        );
      })}
    </div>
  );
}

export default SymmetricWave;
