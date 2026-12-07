import * as React from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "@/components/icons";
import { cn } from "@/lib/utils";

export type SelectOption = { value: string; label: string; disabled?: boolean };

export interface SelectProps
  extends Omit<
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    "children" | "value" | "onChange" | "type"
  > {
  options: SelectOption[];
  placeholder?: string;
  value?: string;
  /** Called with the chosen option value when the reader picks a row. */
  onChange?: (value: string) => void;
}

type Placement = { top: number; left: number; width: number; maxHeight: number; above: boolean };

/**
 * انتخاب. A button that opens a styled listbox, not the operating system's
 * white `<select>` popup: Persian labels keep the page direction, every row is
 * 44px, arrow/Home/End/Enter/Escape work, and the panel is portalled so a card
 * never clips it.
 */
export function Select({
  options,
  placeholder = "انتخاب کن",
  value,
  onChange,
  className,
  disabled,
  id,
  ...props
}: SelectProps) {
  const generatedId = React.useId();
  const triggerId = id ?? generatedId;
  const listId = `${triggerId}-listbox`;

  const [open, setOpen] = React.useState(false);
  const [activeIndex, setActiveIndex] = React.useState(-1);
  const [placement, setPlacement] = React.useState<Placement | null>(null);

  const rootRef = React.useRef<HTMLDivElement>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const panelRef = React.useRef<HTMLUListElement>(null);
  const optionRefs = React.useRef<Array<HTMLLIElement | null>>([]);
  const focusOnOpen = React.useRef(0);
  const typeahead = React.useRef({ text: "", timer: 0 });

  const selectedIndex = options.findIndex((option) => option.value === value);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : undefined;

  const firstEnabled = () => options.findIndex((option) => !option.disabled);
  const step = (from: number, direction: 1 | -1) => {
    let index = from;
    for (let taken = 0; taken < options.length; taken += 1) {
      index = (index + direction + options.length) % options.length;
      if (!options[index]?.disabled) return index;
    }
    return from;
  };

  const measure = () => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const below = window.innerHeight - rect.bottom - 12;
    const above = rect.top - 12;
    const useAbove = below < 160 && above > below;
    setPlacement({
      top: useAbove ? rect.top : rect.bottom,
      left: rect.left,
      width: rect.width,
      maxHeight: Math.min(264, Math.max(96, useAbove ? above : below)),
      above: useAbove,
    });
  };

  const openList = (index?: number) => {
    if (disabled) return;
    let target =
      index ??
      (selectedIndex >= 0 && !options[selectedIndex].disabled ? selectedIndex : firstEnabled());
    if (target < 0) return;
    if (options[target]?.disabled) target = step(target, 1);
    focusOnOpen.current = target;
    setActiveIndex(target);
    measure();
    setOpen(true);
  };

  const close = (returnFocus = true) => {
    setOpen(false);
    setPlacement(null);
    if (returnFocus) triggerRef.current?.focus();
  };

  React.useLayoutEffect(() => {
    if (!open) return;
    optionRefs.current[focusOnOpen.current]?.focus();
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (rootRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      close(false);
    };
    const reposition = () => measure();
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("scroll", reposition, true);
    window.addEventListener("resize", reposition);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("scroll", reposition, true);
      window.removeEventListener("resize", reposition);
    };
  }, [open]);

  React.useEffect(() => () => window.clearTimeout(typeahead.current.timer), []);

  const choose = (index: number) => {
    const option = options[index];
    if (!option || option.disabled) return;
    onChange?.(option.value);
    close();
  };

  const focusOption = (index: number) => {
    setActiveIndex(index);
    optionRefs.current[index]?.focus();
  };

  const onTriggerKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      openList(event.key === "ArrowDown" ? undefined : options.length - 1);
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      openList(event.key === "Home" ? 0 : options.length - 1);
    }
  };

  const onListKeyDown = (event: React.KeyboardEvent<HTMLUListElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      focusOption(step(activeIndex, event.key === "ArrowDown" ? 1 : -1));
      return;
    }
    if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      let index = event.key === "Home" ? 0 : options.length - 1;
      if (options[index]?.disabled) index = step(index, event.key === "Home" ? 1 : -1);
      focusOption(index);
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      choose(activeIndex);
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    if (event.key === "Tab") {
      close(false);
      return;
    }
    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const typed = typeahead.current;
      typed.text += event.key;
      window.clearTimeout(typed.timer);
      typed.timer = window.setTimeout(() => {
        typed.text = "";
      }, 700);
      const match = options.findIndex(
        (option) => !option.disabled && option.label.toLowerCase().startsWith(typed.text.toLowerCase()),
      );
      if (match >= 0) {
        event.preventDefault();
        focusOption(match);
      }
    }
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        {...props}
        id={triggerId}
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onTriggerKeyDown}
        className={cn(
          "flex h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-field border-line-field border-input bg-field px-3 text-start text-sm text-foreground shadow-field transition-colors",
          "focus-visible:border-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
          "disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
      >
        <span className={cn("truncate", !selected && "text-muted-foreground")} dir="auto">
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform duration-150 motion-reduce:transition-none",
            open && "rotate-180",
          )}
        />
      </button>

      {open &&
        placement &&
        createPortal(
          <ul
            ref={panelRef}
            id={listId}
            role="listbox"
            aria-labelledby={triggerId}
            tabIndex={-1}
            onKeyDown={onListKeyDown}
            style={{
              position: "fixed",
              left: placement.left,
              width: placement.width,
              maxHeight: placement.maxHeight,
              ...(placement.above
                ? { bottom: window.innerHeight - placement.top + 4 }
                : { top: placement.top + 4 }),
            }}
            className="scroll-thin z-50 overflow-y-auto rounded-field border border-border bg-popover p-1 text-popover-foreground shadow-overlay"
          >
            {options.map((option, index) => (
              <li
                key={option.value}
                ref={(node) => {
                  optionRefs.current[index] = node;
                }}
                role="option"
                aria-selected={index === selectedIndex}
                aria-disabled={option.disabled || undefined}
                tabIndex={index === activeIndex ? 0 : -1}
                onPointerMove={() => {
                  if (!option.disabled) setActiveIndex(index);
                }}
                onClick={() => choose(index)}
                className={cn(
                  "flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-control px-3 text-sm",
                  "focus-visible:outline-none",
                  index === activeIndex && "bg-accent text-accent-foreground",
                  option.disabled && "cursor-not-allowed opacity-50",
                  index === selectedIndex && "font-medium",
                )}
              >
                <span className="truncate" dir="auto">
                  {option.label}
                </span>
                {index === selectedIndex && <Check className="size-4 shrink-0 text-brand" />}
              </li>
            ))}
          </ul>,
          document.body,
        )}
    </div>
  );
}
