import type { LucideIcon } from "lucide-react";
import { ButtonLink } from "./button";

type Props = {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: { href: string; label: string };
};

export function EmptyState({ icon: Icon, title, description, action }: Props) {
  return (
    <div className="flex flex-col items-center border border-line px-6 py-20 text-center">
      <Icon className="size-8 text-gold" strokeWidth={1.25} aria-hidden />
      <h2 className="mt-6 text-2xl uppercase tracking-wide text-bone">{title}</h2>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-mute-2">{description}</p>
      {action && (
        <ButtonLink href={action.href} variant="outline" className="mt-8">
          {action.label}
        </ButtonLink>
      )}
    </div>
  );
}
