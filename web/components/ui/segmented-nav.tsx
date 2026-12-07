import * as React from "react";
import { cn } from "@/lib/utils";

export interface SegmentedNavItem {
  id: string;
  /** Full name, used as the accessible name and the tooltip. */
  label: string;
  /** Short name that fits the segment. */
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

export interface SegmentedNavProps {
  items: SegmentedNavItem[];
  activeIndex: number;
  onSelect: (index: number) => void;
  ariaLabel: string;
  /** `stack` puts the icon over the label; `inline` keeps them side by side. */
  layout?: "stack" | "inline";
  className?: string;
}

/**
 * One segmented control, two homes: the floating bottom dock on phones and the
 * command deck in the header on desktop. The highlight slides between segments
 * instead of jumping, measured from the live DOM so it survives font loading.
 */
export function SegmentedNav({
  items,
  activeIndex,
  onSelect,
  ariaLabel,
  layout = "stack",
  className,
}: SegmentedNavProps) {
  const navRef = React.useRef<HTMLElement | null>(null);
  const itemRefs = React.useRef<(HTMLAnchorElement | null)[]>([]);
  const [pill, setPill] = React.useState<{ left: number; width: number } | null>(null);
  const current = Math.min(Math.max(activeIndex, 0), Math.max(items.length - 1, 0));

  React.useLayoutEffect(() => {
    const place = () => {
      const item = itemRefs.current[current];
      if (!item) return;
      setPill({ left: item.offsetLeft, width: item.offsetWidth });
    };
    place();
    const nav = navRef.current;
    if (!nav || typeof ResizeObserver === "undefined") {
      return undefined;
    }
    const observer = new ResizeObserver(place);
    observer.observe(nav);
    return () => observer.disconnect();
  }, [current, items.length, layout]);

  if (items.length === 0) return null;

  return (
    <nav
      ref={navRef}
      aria-label={ariaLabel}
      className={cn("relative flex items-stretch gap-0.5", className)}
    >
      {pill && (
        <span
          aria-hidden="true"
          className={cn(
            "absolute rounded-full bg-brand/10 ring-1 ring-brand/25 transition-[left,width] duration-(--motion) ease-motion",
            layout === "stack" ? "bottom-1.5 top-1.5" : "inset-y-1",
          )}
          style={{ left: pill.left, width: pill.width }}
        />
      )}
      {items.map((item, index) => {
        const active = index === current;
        return (
          <a
            key={item.id}
            ref={(element) => {
              itemRefs.current[index] = element;
            }}
            href={`#/${item.id}`}
            aria-label={item.label}
            aria-current={active ? "page" : undefined}
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
              onSelect(index);
            }}
            className={cn(
              "relative z-10 flex min-w-0 items-center justify-center rounded-full text-xs leading-5 text-muted-foreground transition-colors hover:text-foreground",
              layout === "stack" ? "flex-1 flex-col gap-0.5 px-1 py-1.5" : "min-h-11 gap-1.5 px-2.5 py-2",
              active && "text-brand",
            )}
          >
            <item.icon className={cn("shrink-0", layout === "stack" ? "size-5" : "size-4")} />
            <span className="max-w-full truncate">{item.shortLabel}</span>
          </a>
        );
      })}
    </nav>
  );
}
