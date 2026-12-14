import { cn } from "@/lib/utils/cn";

export function SectionHeading({
  eyebrow,
  title,
  sub,
  align = "start",
  className,
}: {
  eyebrow?: string;
  title: string;
  sub?: string;
  align?: "start" | "center";
  className?: string;
}) {
  return (
    <div className={cn("max-w-2xl", align === "center" && "mx-auto text-center", className)}>
      {eyebrow ? <p className="nx-eyebrow">{eyebrow}</p> : null}
      <h2 className="nx-h2 mt-1.5 text-balance">{title}</h2>
      {sub ? <p className="nx-sm mt-1.5 text-pretty text-muted">{sub}</p> : null}
    </div>
  );
}
