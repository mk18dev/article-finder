import * as React from "react";
import "./boot-signal.css";

/**
 * Splash v2 — Signal B, carried in from the approved preview
 * (agent-605e604f…/work/splash-v2/preview/index.html).
 *
 * Markup, CSS and timing are the approved ones. Three values are integration
 * only: the emblem and the maker badge load from /brand, the Persian font is
 * the app's own Vazirmatn, and the layer sits above the app's own z-index 60.
 *
 * The three steps come from real events, in order: the emblem and badge decode,
 * the two fonts load, then two animation frames paint. No timer pretends to be
 * progress and no percentage appears anywhere.
 */

const SEEN_KEY = "article-finder-boot-seen";

const STAGES = ["بارگذاری نشان‌ها", "آماده‌سازی فونت", "آماده‌سازی کارگاه"] as const;
const READY = "آماده";

/** Seen once: 5.06s on screen + 0.44s exit = 5.5s. Repeat in the same session: 2.31 + 0.44 = 2.75s. */
const DWELL_FIRST = 5_060;
const DWELL_REPEAT = 2_310;
const EXIT_MS = 440;

const EMBLEM_SRC = "/brand/seal-signal.svg";
const BADGE_SRC = "/brand/mk18-badge.webp";

const RIBBON_A = "0x1E // EMBLEM.DECODE // FONT.CACHE // WORKSHOP.INIT // SIG.018 // RENDER.LOCK // 0x8F2A // ARTICLE.FINDER // ";
const RIBBON_B = "018A // LOCK 03 // SOURCE.READY // CLAIM.CHECK // EVIDENCE // ";
const RIBBON_B_LINE = `${RIBBON_B}${RIBBON_B}${RIBBON_B}`;

const cx = 416;
const cy = 412;

const GEO_RINGS = [118, 182, 246, 312, 382, 456, 534, 616].map((r, i) => ({
  r,
  width: i % 2 ? 0.7 : 1,
  dash: i % 3 === 2 ? "1 10" : undefined,
}));

const GEO_TICKS = Array.from({ length: 72 }, (_, i) => {
  const a = ((i * 5 - 90) * Math.PI) / 180;
  const major = i % 6 === 0;
  const r1 = 246;
  const r2 = major ? 263 : 255;
  return {
    x1: (cx + Math.cos(a) * r1).toFixed(1),
    y1: (cy + Math.sin(a) * r1).toFixed(1),
    x2: (cx + Math.cos(a) * r2).toFixed(1),
    y2: (cy + Math.sin(a) * r2).toFixed(1),
    width: major ? 1.2 : 0.7,
  };
});

const GEO_DOTS = [-135, -45, 45, 135].map((deg) => {
  const a = (deg * Math.PI) / 180;
  return {
    cx: (cx + Math.cos(a) * 382).toFixed(1),
    cy: (cy + Math.sin(a) * 382).toFixed(1),
  };
});

const EDGE_TICKS = Array.from({ length: Math.ceil((860 - 90) / 38) }, (_, index) => {
  const y = 90 + index * 38;
  const major = (y - 90) % 152 === 0;
  return { y, length: major ? 13 : 6, width: major ? 1 : 0.7 };
});

const RIBBON_FIELD_RINGS: [number, number][] = [
  [620, 418],
  [790, 530],
  [980, 656],
  [1190, 796],
  [1420, 950],
];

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
    // Private mode with storage blocked: the long version shows again, no error.
  }
}

/** Resolves when the image has decoded; the splash must not wait forever on a missing file. */
function preload(src: string) {
  return new Promise<void>((resolve) => {
    const image = new Image();
    image.onload = () => {
      const decoded = image.decode ? image.decode() : Promise.resolve();
      decoded.then(() => resolve(), () => resolve());
    };
    image.onerror = () => resolve();
    image.src = src;
  });
}

function layoutSlices(section: HTMLElement | null) {
  const box = section?.querySelector<HTMLElement>(".b-emblem");
  if (!box) return;
  const slices = Array.from(box.querySelectorAll<HTMLElement>(".b-slice"));
  const size = Math.round(box.clientWidth);
  if (!size || !slices.length) return;
  const h = size / slices.length;
  slices.forEach((slice, i) => {
    slice.style.top = `${(i * h).toFixed(2)}px`;
    slice.style.height = `${h.toFixed(2)}px`;
    slice.style.backgroundSize = `${size}px ${size}px`;
    slice.style.backgroundPosition = `0 ${(-i * h).toFixed(2)}px`;
  });
}

export function BootScreen({ onDismiss }: { onDismiss?: () => void }) {
  const [stage, setStage] = React.useState(0);
  const [leaving, setLeaving] = React.useState(false);
  const [gone, setGone] = React.useState(false);
  const [running, setRunning] = React.useState(false);
  const [repeat] = React.useState(seenBefore);

  const sectionRef = React.useRef<HTMLElement>(null);
  const closed = React.useRef(false);
  const runId = React.useRef(0);
  const timers = React.useRef<number[]>([]);
  const dismissed = React.useRef(onDismiss);
  React.useEffect(() => {
    dismissed.current = onDismiss;
  }, [onDismiss]);

  const later = React.useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timers.current.push(id);
    return id;
  }, []);

  const dismiss = React.useCallback(() => {
    if (closed.current) return;
    closed.current = true;
    runId.current += 1;
    markSeen();
    setLeaving(true);
    dismissed.current?.();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    later(() => {
      setGone(true);
      const main = document.getElementById("main");
      if (main) {
        try {
          main.focus({ preventScroll: true });
        } catch {
          main.focus();
        }
      }
    }, reduce ? 0 : EXIT_MS);
  }, [later]);

  // One run per mount: decode, fonts, two frames. The dwell is a plain timer
  // from mount, so a slow font never adds to the promised 5.5s / 2.75s and the
  // exit does not depend on a wall clock the environment may not advance.
  React.useEffect(() => {
    const section = sectionRef.current;
    const my = ++runId.current;
    let alive = true;
    const dwell = repeat ? DWELL_REPEAT : DWELL_FIRST;

    const leave = () => {
      if (alive && my === runId.current && !closed.current) dismiss();
    };

    layoutSlices(section);
    requestAnimationFrame(() => {
      if (alive) setRunning(true);
    });
    later(() => {
      if (alive) section?.focus({ preventScroll: true });
    }, 60);

    const advance = (next: number) => {
      if (alive && my === runId.current) setStage(next);
    };

    const chain = (async () => {
      await preload(EMBLEM_SRC);
      await preload(BADGE_SRC);
      advance(1);

      const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
      if (fonts) {
        try {
          await Promise.all([fonts.load("1em Paladins"), fonts.load("1em Archivo")]);
          await fonts.ready;
        } catch {
          // A blocked font is still a finished step: the text falls back, the flow moves on.
        }
      }
      advance(2);

      await new Promise<void>((resolve) => {
        let settled = false;
        const done = () => {
          if (!settled) {
            settled = true;
            resolve();
          }
        };
        requestAnimationFrame(() => requestAnimationFrame(done));
        window.setTimeout(done, 180);
      });
      advance(3);
    })();

    void chain;

    // The dwell timer owns the exit, so a preload that never settles cannot
    // keep the splash on screen past the promised moment.
    later(leave, dwell);

    return () => {
      alive = false;
      for (const id of timers.current) window.clearTimeout(id);
      timers.current = [];
    };
  }, [dismiss, later, repeat]);

  // Any deliberate key or tap ends it, as in the approved design; the hint is
  // announced too, so this is not a mouse-only exit.
  React.useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (closed.current) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (["Shift", "Control", "Alt", "Meta", "CapsLock", "AltGraph", "F5", "F11", "F12"].includes(event.key)) return;
      event.preventDefault();
      dismiss();
    };
    const onResize = () => layoutSlices(sectionRef.current);
    window.addEventListener("keydown", onKey, { passive: false });
    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [dismiss]);

  if (gone) return null;

  const label = stage >= 3 ? READY : STAGES[stage];

  return (
    <section
      ref={sectionRef}
      className={`splash s-b${leaving ? " is-leaving" : ""}${running ? " is-run" : ""}`}
      data-stage={stage}
      data-visit={repeat ? "repeat" : "first"}
      role="dialog"
      aria-modal="true"
      aria-labelledby="b-title"
      aria-describedby="b-hint"
      aria-keyshortcuts="Escape"
      tabIndex={-1}
      data-testid="boot-screen"
      onPointerDown={(event) => {
        event.preventDefault();
        dismiss();
      }}
    >
      <p className="sr-only" id="b-hint">
        برای بستن: Escape، هر کلید، یا لمس صفحه.
      </p>

      <svg className="b-bg" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
        <defs>
          <radialGradient id="bbGlow" cx="28%" cy="50%" r="50%">
            <stop offset="0" stopColor="#1a8f7e" stopOpacity=".2" />
            <stop offset=".55" stopColor="#0d5f56" stopOpacity=".07" />
            <stop offset="1" stopColor="#000" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="bbBeamG" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#54c9f2" stopOpacity="0" />
            <stop offset=".38" stopColor="#54c9f2" stopOpacity=".11" />
            <stop offset=".5" stopColor="#d8faff" stopOpacity=".22" />
            <stop offset=".62" stopColor="#54c9f2" stopOpacity=".11" />
            <stop offset="1" stopColor="#54c9f2" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="bbCoreG" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#c8f3ff" stopOpacity="0" />
            <stop offset=".16" stopColor="#c8f3ff" stopOpacity=".3" />
            <stop offset=".5" stopColor="#ffffff" stopOpacity=".55" />
            <stop offset=".84" stopColor="#c8f3ff" stopOpacity=".3" />
            <stop offset="1" stopColor="#c8f3ff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="bbMaskG" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#000" />
            <stop offset=".34" stopColor="#3a3a3a" />
            <stop offset=".5" stopColor="#fff" />
            <stop offset=".66" stopColor="#3a3a3a" />
            <stop offset="1" stopColor="#000" />
          </linearGradient>
          <mask id="bbMask" maskUnits="userSpaceOnUse" x="-260" y="-1200" width="1960" height="3400">
            <rect className="bb-band" x="-40" y="-280" width="1520" height="560" fill="url(#bbMaskG)" />
          </mask>
          <g id="bbGeo">
            {GEO_RINGS.map((ring, i) => (
              <circle
                key={`r${i}`}
                cx={cx}
                cy={cy}
                r={ring.r}
                fill="none"
                strokeWidth={ring.width}
                strokeDasharray={ring.dash}
              />
            ))}
            {GEO_TICKS.map((tick, i) => (
              <line
                key={`t${i}`}
                x1={tick.x1}
                y1={tick.y1}
                x2={tick.x2}
                y2={tick.y2}
                strokeWidth={tick.width}
              />
            ))}
            <line x1="0" y1={cy} x2="1440" y2={cy} strokeWidth=".8" strokeDasharray="1 11" />
            <line x1={cx} y1="26" x2={cx} y2="874" strokeWidth=".8" strokeDasharray="1 11" />
            {GEO_DOTS.map((dot, i) => (
              <circle key={`d${i}`} cx={dot.cx} cy={dot.cy} r="2.4" fill="currentColor" stroke="none" />
            ))}
            {EDGE_TICKS.map((tick, i) => (
              <React.Fragment key={`e${i}`}>
                <line x1="54" y1={tick.y} x2={54 + tick.length} y2={tick.y} strokeWidth={tick.width} />
                <line
                  x1={1386 - tick.length}
                  y1={tick.y}
                  x2="1386"
                  y2={tick.y}
                  strokeWidth={tick.width}
                />
              </React.Fragment>
            ))}
          </g>
          <g id="bbRings">
            {RIBBON_FIELD_RINGS.map(([rx, ry], i) => (
              <ellipse
                key={`f${i}`}
                cx="720"
                cy="450"
                rx={rx}
                ry={Math.min(ry, 900)}
                strokeWidth={i % 2 ? 0.65 : 1}
                strokeDasharray={i % 2 ? "2 13" : undefined}
              />
            ))}
          </g>
        </defs>
        <rect width="1440" height="900" fill="url(#bbGlow)" />
        <g className="bb-base">
          <use href="#bbGeo" />
          <use href="#bbRings" />
        </g>
        <g className="bb-lit" mask="url(#bbMask)">
          <use href="#bbRings" />
        </g>
        <g className="bb-sweep">
          <rect x="0" y="-150" width="1440" height="300" fill="url(#bbBeamG)" />
          <rect x="0" y="-1" width="1440" height="2" fill="url(#bbCoreG)" />
        </g>
      </svg>

      <div className="b-scan" aria-hidden="true" />
      <div className="b-ribbons" aria-hidden="true">
        <div className="b-ribbon b-ribbon--1">
          <span>
            {RIBBON_A}
            {RIBBON_A}
          </span>
          <span>
            {RIBBON_A}
            {RIBBON_A}
          </span>
        </div>
        <div className="b-ribbon b-ribbon--2">
          <span>{RIBBON_B_LINE}</span>
          <span>{RIBBON_B_LINE}</span>
        </div>
      </div>
      <div className="b-grain" aria-hidden="true" />

      <header className="b-meta" aria-hidden="true">
        <span>
          <i className="b-mark" />
          MK18 // BOOT
        </span>
        <span>DECODE / 018</span>
      </header>

      <div className="b-stage">
        <div className="b-main">
          <div className="b-zone">
            <svg className="b-orbit" viewBox="0 0 400 400" aria-hidden="true" focusable="false">
              <circle className="track" cx="200" cy="200" r="196" />
              <circle className="track--dash" cx="200" cy="200" r="190" />
              <circle
                className="arc"
                cx="200"
                cy="200"
                r="196"
                pathLength="1"
                transform="rotate(-90 200 200)"
                style={{ strokeDashoffset: 1 - stage / 3 }}
              />
              <circle className="pulse" cx="200" cy="200" r="196" />
            </svg>
            <span className="b-bracket b-bracket--tl" aria-hidden="true" />
            <span className="b-bracket b-bracket--tr" aria-hidden="true" />
            <span className="b-bracket b-bracket--bl" aria-hidden="true" />
            <span className="b-bracket b-bracket--br" aria-hidden="true" />
            <div className="b-emblem">
              {Array.from({ length: 12 }, (_, i) => (
                <span
                  key={`slice${i}`}
                  className="b-slice"
                  aria-hidden="true"
                  style={{ "--i": i, "--d": i % 2 ? 1 : -1 } as React.CSSProperties}
                />
              ))}
              <span className="b-emblem-full" aria-hidden="true" />
              <span className="b-scanband" aria-hidden="true" />
              <span className="b-raster" aria-hidden="true" />
            </div>
            <span className="b-zone-tag b-zone-tag--1" aria-hidden="true">
              0x18 / A4
            </span>
            <span className="b-zone-tag b-zone-tag--2" aria-hidden="true">
              SIG 02
            </span>
          </div>

          <div className="b-type">
            <p className="b-kicker">Signal · 018</p>
            <div className="b-plate">
              <img className="b-badge" src={BADGE_SRC} alt="" width={256} height={256} />
              <span className="b-plate-text">
                <span className="b-cooked">Cooked up by</span>
                <span className="b-maker" dir="ltr" lang="en">
                  MK18.Dev
                </span>
              </span>
            </div>
            <div className="b-hair" aria-hidden="true">
              <i />
              <s />
            </div>
            <h1 className="b-wordmark" id="b-title" dir="ltr" lang="en">
              Article <em>Finder</em>
            </h1>
            <p className="b-tag">کارگاهی که به هر ادعا شاهد می‌خواهد</p>
          </div>
        </div>
      </div>

      <div className="b-bottom">
        <div
          className="b-rail"
          role="progressbar"
          aria-label="آماده‌سازی برنامه"
          aria-valuetext={label}
        >
          {STAGES.map((stageLabel, index) => (
            <div className="b-g" key={stageLabel} data-g={index}>
              <div className="b-g-head" aria-hidden="true">
                <em>{`0${index + 1}`}</em>
                <span>{["EMBLEM", "FONT", "WORKSHOP"][index]}</span>
              </div>
              <div className="b-segs" aria-hidden="true">
                {Array.from({ length: 6 }, (_, seg) => (
                  <i key={seg} className="b-seg" style={{ "--s": seg } as React.CSSProperties} />
                ))}
              </div>
              <p>{stageLabel}</p>
            </div>
          ))}
        </div>
        <p className="stage-text sr-only" role="status" aria-live="polite">
          {label}
        </p>
      </div>

      <div className="b-foot">
        <span aria-hidden="true">MK18.DEV</span>
        <span aria-hidden="true">BUILD 018</span>
        <button
          type="button"
          className="b-exit"
          data-testid="boot-skip"
          aria-label="رد کردن"
          onClick={dismiss}
        >
          <b className="b-exit-k" aria-hidden="true">ESC</b>
          <span className="b-exit-d" aria-hidden="true">/ CLICK</span>
          <span className="b-exit-m" aria-hidden="true">TAP / SKIP</span>
        </button>
      </div>
    </section>
  );
}
