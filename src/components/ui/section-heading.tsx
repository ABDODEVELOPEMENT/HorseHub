import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/cn";

type Props = {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: { href: string; label: string };
  align?: "left" | "center";
  as?: "h1" | "h2";
  className?: string;
  id?: string;
};

export function SectionHeading({ eyebrow, title, description, action, align = "left", as: Tag = "h2", className, id }: Props) {
  return (
    <div
      className={cn(
        "flex flex-col gap-6 md:flex-row md:items-end md:justify-between",
        align === "center" && "items-center text-center md:flex-col md:items-center",
        className,
      )}
    >
      <div className={cn("max-w-2xl", align === "center" && "mx-auto")}>
        {eyebrow && (
          <p className={cn("eyebrow mb-5 flex items-center gap-4", align === "center" && "justify-center")}>
            <span className="gold-rule" aria-hidden />
            {eyebrow}
          </p>
        )}
        <Tag id={id} className="text-4xl uppercase leading-[1.05] text-bone md:text-5xl lg:text-[3.5rem]">{title}</Tag>
        {description && <p className="mt-5 max-w-xl text-base leading-relaxed text-mute-2">{description}</p>}
      </div>
      {action && (
        <Link
          href={action.href}
          className="group inline-flex shrink-0 items-center gap-3 text-[0.72rem] font-medium uppercase tracking-[0.22em] text-bone/80 transition-colors hover:text-gold"
        >
          {action.label}
          <ArrowRight className="size-4 transition-transform duration-500 group-hover:translate-x-1" strokeWidth={1.5} />
        </Link>
      )}
    </div>
  );
}
