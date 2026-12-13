/**
 * Article Finder icon set — drawn for this product, not copied from a library.
 * Rules live in `web/ICONS.md`. Canvas 16, live area 13, stroke 1.5, round
 * caps and joins, one translucent body plate (`fillOpacity` 0.16) per icon.
 */
import * as React from "react";

export type IconProps = Omit<React.SVGProps<SVGSVGElement>, "children"> & {
  size?: number | string;
  children?: React.ReactNode;
};

function Icon({ children, size = "1em", strokeWidth = 1.5, className, ...rest }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
      {...rest}
    >
      {children}
    </svg>
  );
}

/** Translucent plate behind the strokes: the second tone of the set. */
function Plate({ d }: { d: string }) {
  return <path d={d} fill="currentColor" fillOpacity={0.16} stroke="none" />;
}

/** Rounded-rectangle path, used for every body so the shape can be filled. */
function R(x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  return (
    `M${x + rr} ${y}h${w - 2 * rr}a${rr} ${rr} 0 0 1 ${rr} ${rr}` +
    `v${h - 2 * rr}a${rr} ${rr} 0 0 1 ${-rr} ${rr}` +
    `h${-(w - 2 * rr)}a${rr} ${rr} 0 0 1 ${-rr} ${-rr}` +
    `v${-(h - 2 * rr)}a${rr} ${rr} 0 0 1 ${rr} ${-rr}z`
  );
}

/* ---------------------------------- pages --------------------------------- */

const PAGE = "M4.7 2h4.9l3.4 3.4v8a.8.8 0 0 1-.8.8H4.7a.8.8 0 0 1-.8-.8V2.8a.8.8 0 0 1 .8-.8z";
const FOLD = "M9.6 2v3.4h3.4";

/* ---------------------------------- icons --------------------------------- */

export function House(props: IconProps) {
  const body = R(3.6, 7.1, 8.8, 6.4, 1);
  return (
    <Icon {...props}>
      <Plate d={body} />
      <path d="M2.3 7.4 8 2.5l5.7 4.9" />
      <path d={body} />
      <path d="M6.4 13.5v-3.2h3.2v3.2" />
    </Icon>
  );
}

export function Search(props: IconProps) {
  return (
    <Icon {...props}>
      <Plate d="M7 2.7a4.3 4.3 0 1 1 0 8.6 4.3 4.3 0 0 1 0-8.6z" />
      <circle cx="7" cy="7" r="4.3" />
      <path d="M10.2 10.2 13.5 13.5" />
    </Icon>
  );
}

export function SearchCode(props: IconProps) {
  return (
    <Icon {...props}>
      <Plate d="M6.9 2.6a4.3 4.3 0 1 1 0 8.6 4.3 4.3 0 0 1 0-8.6z" />
      <circle cx="6.9" cy="6.9" r="4.3" />
      <path d="M10.1 10.1 13.5 13.5" />
      <circle cx="6.9" cy="6.9" r="1.1" fill="currentColor" stroke="none" />
    </Icon>
  );
}

export function FlaskConical(props: IconProps) {
  const body = "M6.9 6.7 4.3 12.5a1.05 1.05 0 0 0 .95 1.5h5.5a1.05 1.05 0 0 0 .95-1.5L9.1 6.7z";
  return (
    <Icon {...props}>
      <Plate d={body} />
      <path d="M6 2.4h4" />
      <path d="M6.7 2.7v4" />
      <path d="M9.3 2.7v4" />
      <path d={body} />
      <path d="M5.3 10.5h5.4" />
    </Icon>
  );
}

export function Map(props: IconProps) {
  const body = "M2.4 4.4 6.2 2.8l3.6 1.6 3.8-1.6v8.8l-3.8 1.6-3.6-1.6-3.8 1.6z";
  return (
    <Icon {...props}>
      <Plate d={body} />
      <path d={body} />
      <path d="M6.2 2.8v8.8M9.8 4.4v8.8" />
    </Icon>
  );
}

export function FileSearch(props: IconProps) {
  return (
    <Icon {...props}>
      <Plate d={PAGE} />
      <path d={PAGE} />
      <path d={FOLD} />
      <circle cx="7.6" cy="9.1" r="2" />
      <path d="M9.1 10.6 10.9 12.4" />
    </Icon>
  );
}

export function FileText(props: IconProps) {
  return (
    <Icon {...props}>
      <Plate d={PAGE} />
      <path d={PAGE} />
      <path d={FOLD} />
      <path d="M5.9 8.4h4.2M5.9 10.5h4.2M5.9 12.6h2.6" />
    </Icon>
  );
}

export function FileWarning(props: IconProps) {
  return (
    <Icon {...props}>
      <Plate d={PAGE} />
      <path d={PAGE} />
      <path d={FOLD} />
      <path d="M7.6 7.4v3.2" />
      <circle cx="7.6" cy="12.3" r=".55" fill="currentColor" stroke="none" />
    </Icon>
  );
}

export function FileUp(props: IconProps) {
  return (
    <Icon {...props}>
      <Plate d={PAGE} />
      <path d={PAGE} />
      <path d={FOLD} />
      <path d="M7.6 12.6V8.4" />
      <path d="M6 10 7.6 8.4 9.2 10" />
    </Icon>
  );
}

export function ClipboardCheck(props: IconProps) {
  const body = R(3.6, 3.1, 8.8, 10.5, 1.3);
  return (
    <Icon {...props}>
      <Plate d={body} />
      <path d={body} />
      <path d="M6.5 3.1v-.5a.6.6 0 0 1 .6-.6h1.8a.6.6 0 0 1 .6.6v.5" />
      <path d="M5.9 8.4 7.5 10 10.3 6.9" />
    </Icon>
  );
}

export function BookOpen(props: IconProps) {
  return (
    <Icon {...props}>
      <Plate d="M2.5 4.3c1.9-.9 3.7-.8 5.5.3 1.8-1.1 3.6-1.2 5.5-.3v8c-1.9-.9-3.7-.9-5.5.2-1.8-1.1-3.6-1.1-5.5-.2z" />
      <path d="M2.5 4.3c1.9-.9 3.7-.8 5.5.3 1.8-1.1 3.6-1.2 5.5-.3v8c-1.9-.9-3.7-.9-5.5.2-1.8-1.1-3.6-1.1-5.5-.2z" />
      <path d="M8 4.6v8" />
    </Icon>
  );
}

export function BookOpenText(props: IconProps) {
  return (
    <Icon {...props}>
      <Plate d="M2.5 4.3c1.9-.9 3.7-.8 5.5.3 1.8-1.1 3.6-1.2 5.5-.3v8c-1.9-.9-3.7-.9-5.5.2-1.8-1.1-3.6-1.1-5.5-.2z" />
      <path d="M2.5 4.3c1.9-.9 3.7-.8 5.5.3 1.8-1.1 3.6-1.2 5.5-.3v8c-1.9-.9-3.7-.9-5.5.2-1.8-1.1-3.6-1.1-5.5-.2z" />
      <path d="M8 4.6v8" />
      <path d="M4.2 7h2.3M4.2 9.2h2.3M9.5 7h2.3M9.5 9.2h1.6" />
    </Icon>
  );
}

export function BookMarked(props: IconProps) {
  const body = "M4.4 2.6h7.2a1 1 0 0 1 1 1v9.8H4.4a1.3 1.3 0 0 1-1.3-1.3V3.9a1.3 1.3 0 0 1 1.3-1.3z";
  return (
    <Icon {...props}>
      <Plate d={body} />
      <path d={body} />
      <path d="M5.7 2.6v10.8" />
      <path d="M8.9 2.6v4.3l1.3-1 1.3 1V2.6" />
    </Icon>
  );
}

export function ScrollText(props: IconProps) {
  const body = "M4.4 3.6a1.3 1.3 0 0 1 1.3-1.3h6.1v10.1a1.2 1.2 0 0 1-1.2 1.2H4.4a1.3 1.3 0 0 1-1.3-1.3z";
  return (
    <Icon {...props}>
      <Plate d={body} />
      <path d={body} />
      <path d="M4.4 13.6a1.3 1.3 0 0 0 1.3-1.3V3.6" />
      <path d="M6.6 6h3.2M6.6 8.2h3.2M6.6 10.4h2" />
    </Icon>
  );
}

/* --------------------------------- status --------------------------------- */

export function Check(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M3.4 8.3 6.6 11.5 12.6 4.6" />
    </Icon>
  );
}

export function CheckCircle2(props: IconProps) {
  return (
    <Icon {...props}>
      <Plate d="M8 1.7a6.3 6.3 0 1 1 0 12.6A6.3 6.3 0 0 1 8 1.7z" />
      <circle cx="8" cy="8" r="6.3" />
      <path d="M5.2 8.2 7.2 10.2 10.9 6.3" />
    </Icon>
  );
}

export const CircleCheck = CheckCircle2;

export function CircleDashed(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="8" cy="8" r="6.2" strokeDasharray="1.7 2.4" />
    </Icon>
  );
}

/**
 * Rejected. It is the ringed counterpart of CircleCheck on purpose: a bare X is
 * already the close affordance on the same tab strip, so the outcome needs its
 * own silhouette.
 */
export function CircleX(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="8" cy="8" r="6.2" />
      <path d="M6.2 6.2 9.8 9.8M9.8 6.2 6.2 9.8" />
    </Icon>
  );
}

export function CircleHelp(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="8" cy="8" r="6.2" />
      <path d="M6.1 6.3a1.95 1.95 0 1 1 2.8 1.9c-.6.3-.9.7-.9 1.3" />
      <circle cx="8" cy="11.6" r=".6" fill="currentColor" stroke="none" />
    </Icon>
  );
}

export function AlertCircle(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="8" cy="8" r="6.3" />
      <path d="M8 4.7v4.4" />
      <circle cx="8" cy="11.5" r=".6" fill="currentColor" stroke="none" />
    </Icon>
  );
}

export function AlertTriangle(props: IconProps) {
  const body = "M6.9 2.9 1.8 12.4a1 1 0 0 0 .9 1.5h10.6a1 1 0 0 0 .9-1.5L9.1 2.9a1.25 1.25 0 0 0-2.2 0z";
  return (
    <Icon {...props}>
      <Plate d={body} />
      <path d={body} />
      <path d="M8 6.4v3.4" />
      <circle cx="8" cy="11.9" r=".55" fill="currentColor" stroke="none" />
    </Icon>
  );
}

export function Info(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="8" cy="8" r="6.3" />
      <path d="M8 7.3v4.3" />
      <circle cx="8" cy="4.7" r=".6" fill="currentColor" stroke="none" />
    </Icon>
  );
}

export function Minus(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M3.7 8h8.6" />
    </Icon>
  );
}

export function Plus(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M8 3.7v8.6M3.7 8h8.6" />
    </Icon>
  );
}

export function X(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 4l8 8M12 4l-8 8" />
    </Icon>
  );
}

export function Loader2(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M8 2.7a5.3 5.3 0 1 1-3.8 9" />
    </Icon>
  );
}

/* -------------------------------- security -------------------------------- */

export function ShieldCheck(props: IconProps) {
  const body = "M8 1.9 13 3.8v4.4c0 3.3-2.1 5.4-5 6.3-2.9-.9-5-3-5-6.3V3.8z";
  return (
    <Icon {...props}>
      <Plate d={body} />
      <path d={body} />
      <path d="M5.7 8 7.4 9.7 10.4 6.4" />
    </Icon>
  );
}

export function ShieldQuestion(props: IconProps) {
  const body = "M8 1.9 13 3.8v4.4c0 3.3-2.1 5.4-5 6.3-2.9-.9-5-3-5-6.3V3.8z";
  return (
    <Icon {...props}>
      <Plate d={body} />
      <path d={body} />
      <path d="M6.5 6.4a1.6 1.6 0 1 1 2.3 1.5c-.5.3-.8.6-.8 1.1" />
      <circle cx="8" cy="10.9" r=".5" fill="currentColor" stroke="none" />
    </Icon>
  );
}

export function KeyRound(props: IconProps) {
  return (
    <Icon {...props}>
      <Plate d="M5.4 8.1a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z" />
      <circle cx="5.4" cy="10.6" r="2.5" />
      <path d="M7.2 8.8 13.1 2.9" />
      <path d="M10.4 5.6 11.7 6.9M11.6 4.4 12.7 5.5" />
    </Icon>
  );
}

export function LockKeyhole(props: IconProps) {
  const body = R(3.5, 7.1, 9, 6.3, 1.3);
  return (
    <Icon {...props}>
      <Plate d={body} />
      <path d={body} />
      <path d="M5.5 7.1V5.5a2.5 2.5 0 0 1 5 0v1.6" />
      <path d="M8 9.5v1.7" />
    </Icon>
  );
}

/* -------------------------------- actions --------------------------------- */

export function ArrowLeft(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12.8 8H3.4" />
      <path d="M7 3.7 3.2 8 7 12.3" />
    </Icon>
  );
}

export function ArrowUpLeft(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M11.7 11.7 4.4 4.4" />
      <path d="M4.4 9.5V4.4h5.1" />
    </Icon>
  );
}

export function ArrowDownLeft(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M11.7 4.4 4.4 11.7" />
      <path d="M4.4 6.6v5.1h5.1" />
    </Icon>
  );
}

export function ChevronDown(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4.5 6.4 8 9.9l3.5-3.5" />
    </Icon>
  );
}

export function ChevronLeft(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M9.8 4.2 6 8l3.8 3.8" />
    </Icon>
  );
}

export function ChevronRight(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M6.2 4.2 10 8l-3.8 3.8" />
    </Icon>
  );
}

export function Download(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M8 2.8v7.7" />
      <path d="M4.9 7.5 8 10.6 11.1 7.5" />
      <path d="M3.2 13.2h9.6" />
    </Icon>
  );
}

export function ExternalLink(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M9.3 2.9h3.8v3.8" />
      <path d="M12.7 3.3 7.4 8.6" />
      <path d="M12 9.2v4a1 1 0 0 1-1 1H3.9a1 1 0 0 1-1-1V6.1a1 1 0 0 1 1-1h4" />
    </Icon>
  );
}

export function RotateCcw(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M3.3 4.3v3.6h3.6" />
      <path d="M3.3 7.9a4.9 4.9 0 1 1 1.4 3.5" />
    </Icon>
  );
}

export function Filter(props: IconProps) {
  const body = "M2.6 3.3h10.8L9.1 8.4v4.6l-2.4 1.1V8.4z";
  return (
    <Icon {...props}>
      <Plate d={body} />
      <path d={body} />
    </Icon>
  );
}

export function Maximize2(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M6.2 3.2H3.2v3" />
      <path d="M9.8 3.2h3v3" />
      <path d="M12.8 9.8v3h-3" />
      <path d="M3.2 9.8v3h3" />
    </Icon>
  );
}

export function Inbox(props: IconProps) {
  const body = "M2.6 9.1V4.5a1.1 1.1 0 0 1 1.1-1.1h8.6a1.1 1.1 0 0 1 1.1 1.1v4.6l-1.5 3.4a1 1 0 0 1-.9.6H5a1 1 0 0 1-.9-.6z";
  return (
    <Icon {...props}>
      <Plate d={body} />
      <path d={body} />
      <path d="M2.6 9.1h3.1l.9 1.7h2.8l.9-1.7h3.1" />
    </Icon>
  );
}

export function Layers(props: IconProps) {
  return (
    <Icon {...props}>
      <Plate d="M8 2.1 13.4 5.1 8 8.1 2.6 5.1z" />
      <path d="M8 2.1 13.4 5.1 8 8.1 2.6 5.1z" />
      <path d="M2.6 8 8 11l5.4-3" />
      <path d="M2.6 10.7 8 13.7l5.4-3" />
    </Icon>
  );
}

export function Terminal(props: IconProps) {
  const body = R(2.4, 3.2, 11.2, 9.6, 1.4);
  return (
    <Icon {...props}>
      <Plate d={body} />
      <path d={body} />
      <path d="M4.8 6.4 6.6 8.2 4.8 10" />
      <path d="M8.4 10.2h2.8" />
    </Icon>
  );
}

/* --------------------------------- objects -------------------------------- */

export function Gauge(props: IconProps) {
  return (
    <Icon {...props}>
      <Plate d="M2.2 11.4a5.8 5.8 0 1 1 11.6 0z" />
      <path d="M2.2 11.4a5.8 5.8 0 1 1 11.6 0" />
      <path d="M8 11.4 10.5 8" />
      <circle cx="8" cy="11.4" r=".9" fill="currentColor" stroke="none" />
    </Icon>
  );
}

export function Fingerprint(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M2.9 12.6V9.7a5.1 5.1 0 0 1 10.2 0v2.9" />
      <path d="M5.3 12.9V9.9a2.7 2.7 0 0 1 5.4 0v3" />
      <path d="M7.4 13.1v-3a.6.6 0 0 1 1.2 0v3" />
    </Icon>
  );
}

export function Waypoints(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4.7 11.3c1.9-1.9 2.4-3.6 3.5-5.2 1-1.5 2.3-2.6 3.5-2.9" strokeDasharray="1.6 2" />
      <circle cx="3.3" cy="12.7" r="1.5" fill="currentColor" stroke="none" fillOpacity={0.28} />
      <circle cx="3.3" cy="12.7" r="1.5" />
      <circle cx="12.7" cy="3.3" r="1.5" fill="currentColor" stroke="none" fillOpacity={0.28} />
      <circle cx="12.7" cy="3.3" r="1.5" />
    </Icon>
  );
}

export function Scale(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M8 3.1v9.3" />
      <path d="M3 5.2h10" />
      <path d="M5.6 12.4h4.8" />
      <path d="M2.7 5.2v3.4M13.3 5.2v3.4" />
      <Plate d="M1.4 8.9h3.4l-1.7 2.4z" />
      <path d="M1.4 8.9h3.4l-1.7 2.4z" />
      <Plate d="M11.2 8.9h3.4l-1.7 2.4z" />
      <path d="M11.2 8.9h3.4l-1.7 2.4z" />
      <circle cx="8" cy="4.9" r=".8" fill="currentColor" stroke="none" />
    </Icon>
  );
}

export function Sparkles(props: IconProps) {
  const body = "M7.4 2.2 8.7 5.5 12 6.8 8.7 8.1 7.4 11.4 6.1 8.1 2.8 6.8 6.1 5.5z";
  return (
    <Icon {...props}>
      <Plate d={body} />
      <path d={body} />
      <path d="M12.4 10.1l.6 1.5 1.5.6-1.5.6-.6 1.5-.6-1.5-1.5-.6 1.5-.6z" />
    </Icon>
  );
}
