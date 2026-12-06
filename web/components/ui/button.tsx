import * as React from "react";
import { cn } from "@/lib/utils";

type Variant = "default" | "secondary" | "outline" | "ghost" | "brand" | "destructive";
type Size = "sm" | "md" | "lg" | "icon";

/**
 * One quiet, flat control set: a single radius shared with fields, a 1px line
 * instead of a floating shadow, and an active state that presses inwards.
 * Filled variants are reserved for the one primary action of a view.
 */
const variants: Record<Variant, string> = {
  default:
    "border border-transparent bg-primary text-primary-foreground hover:bg-primary/90",
  secondary:
    "border border-border bg-secondary text-secondary-foreground hover:bg-secondary/80",
  outline:
    "border border-border bg-card/40 text-foreground hover:border-brand/40 hover:bg-accent",
  ghost: "border border-transparent text-muted-foreground hover:bg-accent hover:text-foreground",
  brand:
    "border border-brand/60 bg-brand text-brand-foreground hover:bg-brand/90 shadow-control",
  destructive:
    "border border-transparent bg-destructive text-white hover:bg-destructive/90",
};

const sizes: Record<Size, string> = {
  sm: "h-10 px-3.5 text-sm gap-2",
  md: "h-11 px-4 text-sm gap-2",
  lg: "h-12 px-6 text-base gap-2.5",
  icon: "size-11",
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export function Button({ className, variant = "default", size = "md", type = "button", ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex select-none items-center justify-center whitespace-nowrap rounded-field font-medium leading-5 transition-colors duration-(--motion) ease-motion",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        "disabled:pointer-events-none disabled:opacity-50",
        "active:translate-y-px active:brightness-95",
        "[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  );
}
