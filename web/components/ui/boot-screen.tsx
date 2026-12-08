import * as React from "react";
import { Emblem, MakerBadge } from "@/components/ui/brand";
import { cn, fa } from "@/lib/utils";

// The wave brings framer-motion with it, so it loads as its own chunk while the
// splash is already on screen; the static bars below hold the exact same box.
const SymmetricWave = React.lazy(() => import("@/components/ui/symmetric-wave"));

function WavePlaceholder() {
  return (
    <div className="mb-1 flex h-10 items-center justify-center gap-1.5" aria-hidden="true">
      {[0, 1, 2, 3, 4, 3, 2, 1, 0].map((step, index) => (
        <span
          key={index}
          className="w-1.5 rounded-full bg-brand/80"
          style={{ height: 8 + step * 4 }}
        />
      ))}
    </div>
  );
}

type Phase = "loading" | "leaving" | "done";

const STEPS = [
  { at: 0, label: "چیدن قاب" },
  { at: 34, label: "بارگذاری نشان و فونت" },
  { at: 68, label: "آماده‌سازی کارگاه" },
  { at: 100, label: "آماده" },
];

function stepFor(progress: number) {
  for (let index = STEPS.length - 1; index >= 0; index -= 1) {
    const step = STEPS[index];
    if (step && progress >= step.at) return step.label;
  }
  return STEPS[0]?.label ?? "";
}

/**
 * The first screen: the emblem, the maker's mark under it, and a wave that
 * moves while the app settles. The bar tracks real time rather than a made-up
 * percentage, and reduced motion gets the same information without movement.
 */
export function BootScreen() {
  const [phase, setPhase] = React.useState<Phase>("loading");
  const [progress, setProgress] = React.useState(0);
  // The app emblem and the maker badge are two separate files; hold both back
  // until both have decoded, so the two marks arrive as one block, not one
  // after the other. The timeout keeps a slow image from stalling the splash.
  const [marksReady, setMarksReady] = React.useState(false);

  React.useEffect(() => {
    let alive = true;
    const images = Array.from(document.querySelectorAll<HTMLImageElement>(".boot-screen img"));
    const decoded = Promise.all(
      images.map((image) => (image.decode ? image.decode().catch(() => undefined) : Promise.resolve())),
    );
    // No timeout reveal: if an image is slow the splash ends without it rather
    // than letting one mark appear ahead of the other.
    void decoded.then(() => {
      if (alive) setMarksReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  React.useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Long enough to read the mark, short enough not to be a toll booth.
    const total = reduce ? 900 : 2200;
    const safety = reduce ? 1400 : 3200;
    const started = performance.now();
    let frame = 0;
    let closed = false;

    const tick = (now: number) => {
      const ratio = Math.min(1, (now - started) / total);
      const eased = 1 - Math.pow(1 - ratio, 3);
      setProgress(Math.min(97, Math.round(eased * 100)));
      if (ratio < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    const close = () => {
      if (closed) return;
      closed = true;
      setProgress(100);
      setPhase("leaving");
      window.setTimeout(() => setPhase("done"), reduce ? 0 : 350);
    };

    const fonts =
      "fonts" in document ? document.fonts.ready.then(() => undefined).catch(() => undefined) : Promise.resolve();
    const beat = new Promise((resolve) => window.setTimeout(resolve, total));
    const cap = new Promise((resolve) => window.setTimeout(resolve, safety));
    void Promise.race([Promise.all([fonts, beat]), cap]).then(close);

    return () => {
      cancelAnimationFrame(frame);
      closed = true;
    };
  }, []);

  if (phase === "done") return null;
  const leaving = phase === "leaving";

  return (
    <div
      className={`boot-screen fixed inset-0 flex items-center justify-center bg-background px-6 ${
        leaving ? "boot-screen--leaving" : ""
      }`}
      aria-hidden={leaving ? true : undefined}
    >
      <div className="boot-aura" aria-hidden="true" />
      <div className="relative flex w-full max-w-sm flex-col items-center gap-5 text-center">
        <div
          className={cn(
            "boot-marks flex flex-col items-center gap-5 transition-opacity duration-200",
            marksReady ? "opacity-100" : "opacity-0",
          )}
        >
          <div className="relative flex items-center justify-center">
            <span className="boot-ring" aria-hidden="true" />
            <span className="boot-halo" aria-hidden="true" />
            <div className="relative rounded-full border border-border/60 bg-background/70 p-2 shadow-overlay">
              <Emblem className="size-36 rounded-full md:size-44" />
            </div>
          </div>

          {/* The maker's mark sits directly under the emblem, at a readable size. */}
          <span dir="ltr" className="flex items-center gap-3">
            <MakerBadge className="size-16 shrink-0 rounded-field shadow-overlay md:size-20" />
            <span className="flex flex-col text-start">
              <span className="wordmark text-xs leading-5 text-muted-foreground">Cooked Up By</span>
              <span className="wordmark text-base leading-6 text-foreground">MK18.Dev</span>
            </span>
          </span>
        </div>

        <div>
          <p className="wordmark text-2xl" dir="ltr" lang="en">
            Article <span className="text-brand">Finder</span>
          </p>
          <p className="mt-1 text-sm text-muted-foreground">کارگاهی که به هر ادعا شاهد می‌خواهد</p>
        </div>

        <div
          className="w-full"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          aria-valuetext={`${fa(progress)} درصد`}
          aria-label="آماده‌سازی برنامه"
        >
          <React.Suspense fallback={<WavePlaceholder />}>
            <SymmetricWave className="mb-1" />
          </React.Suspense>
          <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
            <span>{stepFor(progress)}</span>
            <span className="tabular-nums">{fa(progress)}٪</span>
          </div>
        </div>
      </div>
    </div>
  );
}
