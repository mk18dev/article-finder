# Icon set

Origin: drawn for Article Finder after the owner asked for a set in the style of
`skills.ronykax.com/draw-icons`. The style is not copied from an icon library;
every glyph follows the rules below so later icons match these files.

## Rules

- Canvas: `viewBox="0 0 16 16"`; one unit is one pixel at the 16 px display size.
- Live area: 13 units, x/y from 1.5 to 14.5. Geometry snaps to 0.5 units.
- Keyshape: 8.8 × 6.4 blocks, 6.2–6.3 circles, 12 × 8 shields; optical, not strict.
- Construction: stroked paths on a transparent ground. No filled silhouettes.
- Weight: `stroke-width="1.5"` everywhere, uniform. Consumers may override it
  for selected states (`strokeWidth={2.5}` in `StatusIcon`).
- Ends and corners: round caps, round joins. Outer corners of bodies use
  `rx` 1–1.4; interior corners are the stroke's own round join.
- Tones: `currentColor` only. The secondary tone is one translucent body plate
  per icon: `fill="currentColor" fill-opacity="0.16"`, drawn before the strokes.
  Dots and pivots are solid `currentColor`.
- Negative space: details are open strokes with at least 1.5 units of gap from
  the outline; nothing relies on `<mask>` or `<clipPath>`.
- Detail: one object per icon, two or three interior strokes at most. Small
  marks (`.` radius 0.55–0.6) stand for pivots and indicators, never for text.
- Sizes: 12–40 px on screen. One drawing covers every size; the set is tested
  at 12 and 14 px against 16 px, beside `House`, `ShieldCheck` and `Search`.
- Signature: the translucent body plate is the set's shared trait. An icon with
  no closed body (`Check`, arrows, `Loader2`) has no plate.

## Shared parts

- Page: `M4.7 2h4.9l3.4 3.4v8a.8.8 0 0 1-.8.8H4.7a.8.8 0 0 1-.8-.8V2.8a.8.8 0 0 1 .8-.8z`
  with fold `M9.6 2v3.4h3.4`. Used by `FileSearch`, `FileText`, `FileWarning`, `FileUp`.
- Open book: `M2.5 4.3c1.9-.9 3.7-.8 5.5.3 1.8-1.1 3.6-1.2 5.5-.3v8c-1.9-.9-3.7-.9-5.5.2-1.8-1.1-3.6-1.1-5.5-.2z`
  with spine `M8 4.6v8`.
- Shield: `M8 1.9 13 3.8v4.4c0 3.3-2.1 5.4-5 6.3-2.9-.9-5-3-5-6.3V3.8z`.
- Rounded body: `R(x, y, w, h, r)` in `components/icons.tsx`; used wherever a
  filled plate needs the same outline as its stroke.

## Decisions

- Duotone over solid: the dashboard is dark with one amber accent; a filled
  icon set fights the amber. 16% tint reads as material without a second color.
- `CircleCheck` and `CheckCircle2` share one drawing; the product uses both
  names from different components and they mean the same state.
- `SearchCode` keeps a dot in the lens instead of a code glyph: a `</>` mark
  breaks below 16 px. The dot keeps the brand mark legible at 14 px.
- `Loader2` is a 270° arc, not eight spokes: at 14 px spokes alias into a blob.
- State color comes from the surrounding class (`text-brand`, `text-success`),
  never from the icon file.

## Pipeline

Geometry is written by hand in `components/icons.tsx`; `R()` only builds the
rounded-rect path strings. No boolean or rough generators are used, so the
files are the pipeline.
