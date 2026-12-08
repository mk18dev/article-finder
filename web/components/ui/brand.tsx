import { cn } from "@/lib/utils";

/** The project emblem: a brass ring around an open book, drawn once and reused. */
export function Emblem({ className }: { className?: string }) {
  return (
    <img
      src="/brand/emblem-256.webp"
      width={256}
      height={256}
      alt=""
      aria-hidden="true"
      decoding="async"
      className={cn("select-none", className)}
    />
  );
}

/** The maker's badge that sits under the emblem on the boot screen. */
export function MakerBadge({ className }: { className?: string }) {
  return (
    <img
      src="/brand/mk18-badge.webp"
      width={256}
      height={256}
      alt=""
      aria-hidden="true"
      decoding="async"
      className={cn("select-none", className)}
    />
  );
}
