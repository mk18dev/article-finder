import * as React from "react";
import { cn } from "@/lib/utils";

export interface LimelightNavItem {
  id: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick?: () => void;
}

export interface LimelightNavProps {
  items: LimelightNavItem[];
  /** Controlled active index; omit to let the bar track its own clicks. */
  activeIndex?: number;
  onTabChange?: (index: number) => void;
  ariaLabel?: string;
  className?: string;
}

/**
 * A pill navigation with a limelight indicator that slides under the active
 * item. The indicator is positioned from measured offsets, not from a fixed
 * width, so Persian labels of different lengths stay centred.
 */
export function LimelightNav({
  items,
  activeIndex,
  onTabChange,
  ariaLabel,
  className,
}: LimelightNavProps) {
  const [internalIndex, setInternalIndex] = React.useState(0);
  const current = activeIndex ?? internalIndex;
  const [ready, setReady] = React.useState(false);
  const navRef = React.useRef<HTMLElement | null>(null);
  const barRef = React.useRef<HTMLSpanElement | null>(null);
  const itemRefs = React.useRef<(HTMLAnchorElement | null)[]>([]);

  React.useLayoutEffect(() => {
    const place = () => {
      const bar = barRef.current;
      const item = itemRefs.current[current];
      if (!bar || !item) return;
      // offsetLeft/offsetWidth are physical in every direction; using them keeps
      // the bar centred in RTL, where logical insets would flip the axis.
      bar.style.left = `${item.offsetLeft + item.offsetWidth / 2 - bar.offsetWidth / 2}px`;
    };

    place();
    if (!ready) {
      const timer = window.setTimeout(() => setReady(true), 50);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [current, ready, items.length]);

  React.useEffect(() => {
    const nav = navRef.current;
    if (!nav || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(() => {
      const bar = barRef.current;
      const item = itemRefs.current[current];
      if (!bar || !item) return;
      bar.style.left = `${item.offsetLeft + item.offsetWidth / 2 - bar.offsetWidth / 2}px`;
    });
    observer.observe(nav);
    return () => observer.disconnect();
  }, [current]);

  if (items.length === 0) return null;

  return (
    <nav
      ref={navRef}
      aria-label={ariaLabel}
      className={cn(
        "relative inline-flex items-center gap-0.5 rounded-full border border-border bg-card/60 px-1.5 backdrop-blur-md",
        className,
      )}
    >
      {items.map((item, index) => (
        <a
          key={item.id}
          ref={(el) => {
            itemRefs.current[index] = el;
          }}
          href={`#/${item.id}`}
          aria-label={item.label}
          aria-current={current === index ? "page" : undefined}
          onClick={(event) => {
            event.preventDefault();
            setInternalIndex(index);
            onTabChange?.(index);
            item.onClick?.();
          }}
          className={cn(
            "relative z-20 flex min-h-11 items-center gap-1.5 rounded-full px-3 text-xs transition-colors",
            current === index
              ? "text-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <item.icon className={cn("size-4 shrink-0", current === index ? "opacity-100" : "opacity-60")} />
          <span className="hidden whitespace-nowrap lg:inline">{item.label}</span>
        </a>
      ))}

      <span
        ref={barRef}
        aria-hidden="true"
        className={cn(
          "limelight-bar absolute top-0 z-10 h-0.5 w-10 rounded-full",
          ready && "transition-[left] duration-300 ease-motion",
        )}
        style={{ left: "-999px" }}
      >
        <span className="limelight-cone absolute top-0 pointer-events-none" />
      </span>
    </nav>
  );
}
