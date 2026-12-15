import { cn } from "@/lib/utils/cn";

export function SectionHeading({
  title,
  sub,
  align = "start",
  className,
}: {
  title: string;
  sub?: string;
  align?: "start" | "center";
  className?: string;
}) {
  return (
    <div className={cn("max-w-2xl", align === "center" && "mx-auto text-center", className)}>
      <h2 className="nx-h2 text-balance">{title}</h2>
      {sub ? <p className="nx-sm mt-1.5 text-pretty text-muted">{sub}</p> : null}
    </div>
  );
}
