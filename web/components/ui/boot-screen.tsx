import * as React from "react";
import { Emblem, MakerBadge } from "@/components/ui/brand";
import { Button } from "@/components/ui/button";
import { cn, fa } from "@/lib/utils";

// The wave brings framer-motion with it, so it loads as its own chunk while the
// splash is already on screen; the static bars below hold the exact same box.
const SymmetricWave = React.lazy(() => import("@/components/ui/symmetric-wave"));

const SEEN_KEY = "article-finder-boot-seen";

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

/** The three things the splash actually waits for, in order. */
const STAGES = ["بارگذاری نشان‌ها", "آماده‌سازی فونت", "آماده‌سازی کارگاه"] as const;

function seenBefore() {
  try {
    return sessionStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

function markSeen() {
  try {
    sessionStorage.setItem(SEEN_KEY, "1");
  } catch {
    // Private mode with storage blocked: the splash simply shows in full again.
  }
}

/**
 * The first screen: the emblem, the maker's mark under it, and a wave that
 * moves while the app settles. It reports the three real steps instead of a
 * made-up percentage, it can be dismissed with a click, the skip button or
 * Escape, and it is shorter on a return visit in the same session.
 */
export function BootScreen() {
  const [phase, setPhase] = React.useState<Phase>("loading");
  const [done, setDone] = React.useState(0);
  // The app emblem and the maker badge are two separate files; hold both back
  // until both have decoded, so the two marks arrive as one block, not one
  // after the other.
  const [marksReady, setMarksReady] = React.useState(false);
  const finished = React.useRef(false);
  const timers = React.useRef<number[]>([]);

  const close = React.useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    markSeen();
    setDone(STAGES.length);
    setPhase("leaving");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    timers.current.push(window.setTimeout(() => setPhase("done"), reduce ? 0 : 320));
  }, []);

  React.useEffect(() => {
    let alive = true;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // First visit keeps the brand moment; a later visit in the same session
    // gets out of the way. Escape, a click or the skip button ends it early.
    const dwell = reduce ? 400 : seenBefore() ? 700 : 2200;
    const started = performance.now();

    const images = Array.from(document.querySelectorAll<HTMLImageElement>(".boot-screen img"));
    const decoded = Promise.all(
      images.map((image) => (image.decode ? image.decode().catch(() => undefined) : Promise.resolve())),
    ).then(() => {
      if (!alive) return;
      setMarksReady(true);
      setDone((current) => Math.max(current, 1));
    });

    const fonts =
      "fonts" in document ? document.fonts.ready.catch(() => undefined) : Promise.resolve();
    const fontStep = fonts.then(() => {
      if (alive) setDone((current) => Math.max(current, 2));
    });

    void Promise.all([decoded, fontStep]).then(() => {
      if (!alive) return;
      const wait = Math.max(0, dwell - (performance.now() - started));
      timers.current.push(
        window.setTimeout(() => {
          if (!alive) return;
          setDone(STAGES.length);
          close();
        }, wait),
      );
    });

    return () => {
      alive = false;
    };
  }, [close]);

  // Any deliberate gesture dismisses the splash. Escape is announced to screen
  // readers too, so the gesture is not mouse-only.
  React.useEffect(() => {
    if (phase !== "loading") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" || event.key === "Enter" || event.key === " ") close();
    };
    const onClick = () => close();
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onClick);
    };
  }, [phase, close]);

  React.useEffect(
    () => () => {
      for (const timer of timers.current) window.clearTimeout(timer);
    },
    [],
  );

  if (phase === "done") return null;
  const leaving = phase === "leaving";
  const stage = Math.min(done, STAGES.length - 1);
  const label = STAGES[stage] ?? STAGES[0];

  return (
    <div
      className={`boot-screen fixed inset-0 flex items-center justify-center bg-background px-6 ${
        leaving ? "boot-screen--leaving" : ""
      }`}
      aria-hidden={leaving ? true : undefined}
      data-testid="boot-screen"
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
              <span className="maker-mark text-base leading-6 text-muted-foreground">Cooked Up By</span>
              <span className="maker-mark text-2xl leading-8 text-foreground">MK18.Dev</span>
            </span>
          </span>
        </div>

        <div>
          <p className="wordmark text-2xl" dir="ltr" lang="en">
            Article <span className="text-brand">Finder</span>
          </p>
          <p className="mt-1 text-sm text-muted-foreground">کارگاهی که به هر ادعا شاهد می‌خواهد</p>
        </div>

        <div className="w-full">
          <div
            className="mb-1"
            role="progressbar"
            aria-label="آماده‌سازی برنامه"
            aria-valuetext={done >= STAGES.length ? "آماده" : label}
          >
            <React.Suspense fallback={<WavePlaceholder />}>
              <SymmetricWave />
            </React.Suspense>
          </div>
          <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
            <span data-testid="boot-stage" role="status" aria-live="polite">
              {done >= STAGES.length ? "آماده" : label}
            </span>
            <span className="tabular-nums" dir="rtl">
              گام {fa(Math.min(done + 1, STAGES.length))} از {fa(STAGES.length)}
            </span>
          </div>
        </div>

        <Button
          variant="ghost"
          size="sm"
          data-testid="boot-skip"
          onClick={close}
          className="min-h-11 text-muted-foreground"
        >
          رد کردن
        </Button>
      </div>
    </div>
  );
}
