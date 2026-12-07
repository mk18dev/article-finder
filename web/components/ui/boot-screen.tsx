import * as React from "react";
import { Emblem, MakerBadge } from "@/components/ui/brand";
import { fa } from "@/lib/utils";

type Phase = "loading" | "leaving" | "done";

const STEPS = [
  { at: 0, label: "بارگذاری رابط" },
  { at: 38, label: "آماده‌سازی موتور" },
  { at: 76, label: "تنظیم چیدمان" },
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
 * The first screen: the emblem, a real progress bar and the maker's badge.
 * It holds for one short beat, waits for the webfont, then fades out. The bar
 * tracks time rather than a fake percentage, and reduced motion gets a still
 * frame with the same information.
 */
export function BootScreen() {
  const [phase, setPhase] = React.useState<Phase>("loading");
  const [progress, setProgress] = React.useState(0);

  React.useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const total = reduce ? 260 : 1250;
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
      window.setTimeout(() => setPhase("done"), reduce ? 0 : 300);
    };

    const fonts =
      "fonts" in document ? document.fonts.ready.then(() => undefined).catch(() => undefined) : Promise.resolve();
    const beat = new Promise((resolve) => window.setTimeout(resolve, total));
    const safety = new Promise((resolve) => window.setTimeout(resolve, reduce ? 400 : 2400));
    void Promise.race([Promise.all([fonts, beat]), safety]).then(close);

    return () => {
      cancelAnimationFrame(frame);
      closed = true;
    };
  }, []);

  if (phase === "done") return null;

  return (
    <div
      className={`boot-screen fixed inset-0 flex items-center justify-center bg-background px-6 ${
        phase === "leaving" ? "boot-screen--leaving" : ""
      }`}
      aria-hidden={phase === "leaving" ? true : undefined}
    >
      <div className="boot-aura" aria-hidden="true" />
      <div className="relative flex w-full max-w-sm flex-col items-center gap-6 text-center">
        <div className="relative flex items-center justify-center">
          <span className="boot-ring" aria-hidden="true" />
          <span className="boot-halo" aria-hidden="true" />
          <div className="relative mb-4 rounded-full border border-border/60 bg-background/70 p-2 shadow-overlay">
            <Emblem className="size-32 rounded-full md:size-40" />
            {/* The maker mark sits under the emblem, like a punch mark under a seal. */}
            <div className="absolute inset-x-0 -bottom-4 flex justify-center">
              <span className="flex items-center gap-1.5 rounded-full border border-border/80 bg-background px-2 py-1 shadow-overlay">
                <MakerBadge className="size-6 rounded-full" />
                <span className="wordmark text-xs leading-4" dir="ltr" lang="en">
                  MK18
                </span>
              </span>
            </div>
          </div>
        </div>

        <div>
          <p className="wordmark text-2xl" dir="ltr" lang="en">
            Article <span className="text-brand">Finder</span>
          </p>
          <p className="mt-1 text-sm text-muted-foreground">کارگاه پژوهش شاهد‌محور</p>
        </div>

        <div className="w-full">
          <div className="h-1.5 overflow-hidden rounded-full bg-secondary" aria-hidden="true">
            <div className="boot-bar h-full rounded-full" style={{ width: `${progress}%` }}>
              <span className="boot-sheen" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-2 flex items-center justify-between gap-3 text-xs text-muted-foreground">
            <span>{stepFor(progress)}</span>
            <span className="tabular-nums">{fa(progress)}٪</span>
          </div>
          <p className="sr-only">در حال بارگذاری برنامه. لطفاً کمی صبر کنید.</p>
        </div>
      </div>
    </div>
  );
}
