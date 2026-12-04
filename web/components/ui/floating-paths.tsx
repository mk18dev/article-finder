import * as React from "react";
import { LazyMotion, domAnimation, m, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

export interface FloatingPathsBackgroundProps {
  /** جهت قوس‌ها؛ ۱ و ‎-۱ آینهٔ هم‌اند. */
  position?: number;
  /** تعداد قوس‌ها؛ روی موبایل کمتر می‌شود. */
  count?: number;
  className?: string;
  children?: React.ReactNode;
}

/**
 * قوس‌های موازی که از بالای کادر می‌آیند و پایین می‌روند. هندسه نسبت به
 * نمونهٔ اصلی هم‌خانواده است، ولی داخل ویوباکس ۶۹۶×۳۱۶ می‌ماند تا در
 * هیرو نصف صفحه خالی نماند.
 */
function pathFor(index: number, position: number): string {
  const direction = position >= 0 ? 1 : -1;
  const x0 = -150 + index * 22 * direction;
  return `M${x0} -40C${x0 + 55} 110 ${x0 + 105} 175 ${x0 + 205} 380`;
}

/**
 * پس‌زمینهٔ قوس‌های نوری پشت هیرو. بدون کلیک، خارج از درخت دسترس‌پذیری
 * و با احترام به prefers-reduced-motion: در آن حالت خط‌های ساکن می‌مانند.
 */
export function FloatingPathsBackground({
  position = 1,
  count = 28,
  className,
  children,
}: FloatingPathsBackgroundProps) {
  const reduceMotion = useReducedMotion() ?? false;
  const paths = React.useMemo(
    () =>
      Array.from({ length: count }, (_, index) => ({
        id: index,
        d: pathFor(index, position),
        width: 0.6 + index * 0.02,
        opacity: Math.min(0.08 + index * 0.014, 0.5),
        duration: 9 + (index % 6) * 2.5,
        delay: (index % 7) * 0.6,
      })),
    [count, position],
  );

  return (
    <div className={cn("relative w-full", className)}>
      <svg
        aria-hidden="true"
        focusable="false"
        className="pointer-events-none absolute inset-0 size-full text-brand"
        viewBox="0 0 696 316"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
      >
        <LazyMotion features={domAnimation} strict>
          {paths.map((path) => (
          <m.path
            key={path.id}
            d={path.d}
            stroke="currentColor"
            strokeWidth={path.width}
            strokeOpacity={path.opacity}
            strokeLinecap="round"
            pathLength={reduceMotion ? 0.6 : 0.35}
            initial={false}
            animate={
              reduceMotion
                ? undefined
                : { pathOffset: [0, 1], opacity: [0.25, 0.6, 0.25] }
            }
            transition={
              reduceMotion
                ? undefined
                : {
                    duration: path.duration,
                    delay: path.delay,
                    repeat: Number.POSITIVE_INFINITY,
                    ease: "linear",
                  }
            }
          />
        ))}
        </LazyMotion>
      </svg>
      {children}
    </div>
  );
}
