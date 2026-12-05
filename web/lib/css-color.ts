/**
 * Colour helpers for canvas artwork.
 *
 * The design system keeps every colour in a token (`oklch(...)`,
 * `color-mix(...)`), but canvas and `hsl()` maths need concrete RGB. A 1x1
 * probe canvas is the browser's own parser, so tokens stay authoritative and
 * no hex copy of the palette is needed here.
 */

let probe: CanvasRenderingContext2D | null = null;

function probeContext(): CanvasRenderingContext2D | null {
  if (typeof document === "undefined") return null;
  if (!probe) {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    probe = canvas.getContext("2d", { willReadFrequently: true });
  }
  return probe;
}

/** Resolve a CSS colour string to an RGB triple, or null when it is invalid. */
export function cssColorToRgb(input: string | undefined | null): [number, number, number] | null {
  const raw = input?.trim();
  if (!raw) return null;
  const ctx = probeContext();
  if (!ctx) return null;
  try {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = "#010203"; // sentinel: an invalid value leaves it in place
    ctx.fillStyle = raw;
    if (ctx.fillStyle === "#010203") return null;
    ctx.fillRect(0, 0, 1, 1);
    const data = ctx.getImageData(0, 0, 1, 1).data;
    return [data[0], data[1], data[2]];
  } catch {
    return null;
  }
}

/** Resolve a CSS colour string to `rgb(r g b)`, or null. */
export function cssColorToRgbString(input: string | undefined | null): string | null {
  const rgb = cssColorToRgb(input);
  return rgb ? `rgb(${rgb[0]} ${rgb[1]} ${rgb[2]})` : null;
}
