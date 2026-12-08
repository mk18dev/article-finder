import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

/** The delay multiplier for each bar; the shape is a symmetric wave. */
const SHAPE = [0, 1, 2, 3, 4, 3, 2, 1, 0];
const LOW = 8;
const HIGH = 24;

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
  const reduce = useReducedMotion();
  const paused = still ?? reduce;
  const profile = SHAPE.map((step) => LOW + step * 4);

  return (
    <div className={cn("flex h-10 items-center justify-center gap-1.5", className)} aria-hidden="true">
      {SHAPE.map((step, index) =>
        paused ? (
          <span
            key={index}
            className={cn("w-1.5 rounded-full", barClassName)}
            style={{ height: profile[index] }}
          />
        ) : (
          <motion.span
            key={index}
            className={cn("w-1.5 rounded-full", barClassName)}
            initial={{ height: profile[index] }}
            animate={{ height: [LOW, HIGH, LOW] }}
            transition={{
              duration,
              repeat: Infinity,
              delay: step * 0.09,
              ease: "easeInOut",
            }}
          />
        ),
      )}
    </div>
  );
}

export default SymmetricWave;
