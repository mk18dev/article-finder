import { cn } from "@/lib/utils";
import { SegmentedNav, type SegmentedNavItem } from "./segmented-nav";

export type BottomDockItem = SegmentedNavItem;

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
  if (items.length === 0) return null;

  return (
    <div
      className={cn(
        "dock-wrap pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center px-3",
        className,
      )}
    >
      <SegmentedNav
        items={items}
        activeIndex={activeIndex}
        onSelect={onSelect}
        ariaLabel={ariaLabel ?? "بخش‌ها"}
        layout="stack"
        className="pointer-events-auto w-full max-w-md rounded-full border border-border/80 bg-background/90 p-1.5 shadow-overlay backdrop-blur-xl"
      />
    </div>
  );
}
