import type { ReactNode } from "react";
import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * The quick answer at the top of a page. It is an ordinary section with a
 * heading so the text is in the server-rendered HTML and reads in order.
 */
export function AnswerCard({
  title,
  children,
  className,
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className={cn("rounded-2xl border border-border bg-card p-5", className)}
    >
      <h2 id={id} className="font-heading text-base font-bold">
        {title}
      </h2>
      <div className="mt-2 flex flex-col gap-2 text-sm leading-relaxed text-muted-foreground">
        {children}
      </div>
    </section>
  );
}
