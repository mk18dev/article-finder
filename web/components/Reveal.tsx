import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * محتوای پایین صفحه را وقتی به دید کاربر می‌رسد وارد می‌کند.
 * اگر کاربر حرکت کمتر بخواهد یا مرورگر ناظر نداشته باشد، بی‌درنگ نمایان است.
 */
export function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [visible, setVisible] = React.useState(() => {
    if (typeof window === "undefined") return true;
    return (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !("IntersectionObserver" in window)
    );
  });

  React.useEffect(() => {
    if (visible) return;
    const node = ref.current;
    if (!node) return;
    const show = () => setVisible(true);
    // A jump scroll (End key, anchor) can skip the observer window entirely,
    // so also reveal anything whose top has reached the viewport.
    const check = () => {
      if (node.getBoundingClientRect().top < window.innerHeight) show();
    };
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) show();
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" },
    );
    observer.observe(node);
    window.addEventListener("scroll", check, { passive: true });
    check();
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", check);
    };
  }, [visible]);

  return (
    <div
      ref={ref}
      className={cn("reveal-scroll", visible && "is-visible", className)}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}
