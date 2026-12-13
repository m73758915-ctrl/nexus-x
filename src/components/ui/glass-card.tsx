import { cn } from "@/lib/utils/cn";

export function GlassCard({
  children,
  className,
  hover = false,
  as: Tag = "div",
}: {
  children: React.ReactNode;
  className?: string;
  hover?: boolean;
  as?: "div" | "section" | "article" | "li";
}) {
  return (
    <Tag
      className={cn(
        "glass rounded-3xl",
        hover &&
          "transition duration-300 hover:border-line-strong hover:shadow-[0_24px_60px_-40px_var(--nx-glow)]",
        className,
      )}
    >
      {children}
    </Tag>
  );
}
