"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { X } from "@/components/icons";
import { cn } from "@/lib/utils";

export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  /** alertdialog blocks outside-click dismissal. */
  role?: "dialog" | "alertdialog";
  className?: string;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * پنجره (مودال). Closes on Escape and overlay click, locks body scroll,
 * keeps Tab inside the panel, hides the app from assistive tech, moves focus
 * to [data-autofocus] (or the first control) and restores it on close.
 */
export function Dialog({ open, onOpenChange, title, description, children, footer, role = "dialog", className }: DialogProps) {
  const panel = React.useRef<HTMLDivElement>(null);
  const titleId = React.useId();
  const descId = React.useId();
  const change = React.useRef(onOpenChange);
  React.useEffect(() => {
    change.current = onOpenChange;
  }, [onOpenChange]);

  React.useEffect(() => {
    if (!open) return;
    const root = document.getElementById("root");
    const prev = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    const prevInert = root?.inert ?? false;
    document.body.style.overflow = "hidden";
    if (root) root.inert = true;

    const focusables = () =>
      Array.from(panel.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []).filter(
        (element) => element.getClientRects().length > 0,
      );
    const initial =
      panel.current?.querySelector<HTMLElement>("[data-autofocus]") ?? focusables()[0] ?? panel.current;
    initial?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        change.current(false);
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusables();
      if (items.length === 0) {
        event.preventDefault();
        panel.current?.focus();
        return;
      }
      const head = items[0];
      const tail = items[items.length - 1];
      const active = document.activeElement;
      const inside = active instanceof Node && panel.current?.contains(active);
      if (event.shiftKey && (!inside || active === head)) {
        event.preventDefault();
        tail.focus();
      } else if (!event.shiftKey && (!inside || active === tail)) {
        event.preventDefault();
        head.focus();
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.body.style.overflow = prevOverflow;
      if (root) root.inert = prevInert;
      prev?.focus();
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-background/80 p-4 backdrop-blur-sm sm:items-center"
      onClick={() => role === "dialog" && change.current(false)}
    >
      <div
        ref={panel}
        role={role}
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
        className={cn(
          "overlay-in w-full max-w-md rounded-surface border-line border-border bg-popover p-5 text-popover-foreground shadow-overlay",
          className,
        )}
      >
        {(title || role === "dialog") && (
          <div className="flex items-start justify-between gap-4">
            <div>
              {title && <h2 id={titleId} className="text-base font-semibold">{title}</h2>}
              {description && <p id={descId} className="mt-1 text-sm text-muted-foreground">{description}</p>}
            </div>
            {role === "dialog" && (
              <button
                type="button"
                aria-label="بستن"
                onClick={() => change.current(false)}
                className="-me-2 -mt-2 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-control text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            )}
          </div>
        )}
        {children && <div className="mt-4">{children}</div>}
        {footer && <div className="mt-5 flex flex-wrap justify-start gap-2">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
