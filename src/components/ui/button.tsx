import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

type Variant = "gold" | "outline" | "ghost" | "light";
type Size = "sm" | "md" | "lg";

const base =
  "group/btn relative inline-flex items-center justify-center gap-2.5 whitespace-nowrap font-sans text-[0.72rem] font-medium uppercase tracking-[0.22em] transition-[background-color,color,border-color,transform] duration-500 ease-[var(--ease-cinema)] disabled:pointer-events-none disabled:opacity-50";

const variants: Record<Variant, string> = {
  gold: "bg-gold text-ink hover:bg-gold-soft",
  outline: "border border-bone/30 text-bone hover:border-gold hover:text-gold",
  ghost: "text-bone/80 hover:text-gold",
  light: "bg-bone text-ink hover:bg-gold",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-4",
  md: "h-12 px-7",
  lg: "h-14 px-9",
};

export function buttonClasses(variant: Variant = "gold", size: Size = "md", className?: string) {
  return cn(base, variants[variant], variant === "ghost" ? "px-0" : sizes[size], className);
}

type ButtonProps = ComponentProps<"button"> & { variant?: Variant; size?: Size };

export function Button({ variant = "gold", size = "md", className, ...props }: ButtonProps) {
  return <button className={buttonClasses(variant, size, className)} {...props} />;
}

type ButtonLinkProps = ComponentProps<typeof Link> & { variant?: Variant; size?: Size };

export function ButtonLink({ variant = "gold", size = "md", className, ...props }: ButtonLinkProps) {
  return <Link className={buttonClasses(variant, size, className)} {...props} />;
}
