import * as React from "react";
import { cn } from "@/lib/utils";

export interface BottomDockItem {
  id: string;
  /** Full name, used as the accessible name and the tooltip. */
  label: string;
  /** Short name that fits the tab width. */
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

export interface BottomDockProps {
  items: BottomDockItem[];
  activeIndex: number;
  onSelect: (index: number) => void;
  ariaLabel?: string;
  className?: string;
}

/**
 * A floating bottom tab bar, one flat row of icon plus label. It sits above
 * the content with equal air on each side, so it never hugs a screen edge,
 * and the highlight slides between tabs instead of jumping.
 */
export function BottomDock({ items, activeIndex, onSelect, ariaLabel, className }: BottomDockProps) {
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
    if (!nav || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(place);
    observer.observe(nav);
    return () => observer.disconnect();
  }, [current, items.length]);

  if (items.length === 0) return null;

  return (
    <div className={cn("dock-wrap pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center px-3", className)}>
      <nav
        ref={navRef}
        aria-label={ariaLabel}
        className="pointer-events-auto relative flex w-full max-w-md items-stretch gap-0.5 rounded-full border border-border/80 bg-background/90 p-1.5 shadow-overlay backdrop-blur-xl"
      >
        {pill && (
          <span
            aria-hidden="true"
            className="absolute bottom-1.5 top-1.5 rounded-full bg-brand/10 transition-[left,width] duration-(--motion) ease-motion"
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
                "relative z-10 flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-1 py-1.5 text-xs leading-5 transition-colors",
                active ? "text-brand" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <item.icon className="size-5 shrink-0" />
              <span className="max-w-full truncate">{item.shortLabel}</span>
            </a>
          );
        })}
      </nav>
    </div>
  );
}
