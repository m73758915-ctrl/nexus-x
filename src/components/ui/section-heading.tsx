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
      {eyebrow ? (
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">
          {eyebrow}
        </p>
      ) : null}
      <h2 className="text-balance text-2xl font-semibold tracking-tight text-main sm:text-[1.7rem]">
        {title}
      </h2>
      {sub ? <p className="mt-2 text-pretty text-sm leading-relaxed text-muted">{sub}</p> : null}
    </div>
  );
}
