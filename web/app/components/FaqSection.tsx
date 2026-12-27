import type { ReactNode } from "react";

export interface FaqItem {
  question: string;
  answer: ReactNode;
}

/**
 * Frequently asked questions, rendered as visible headings and answers. No
 * collapsed disclosure and no FAQPage JSON-LD: the text belongs in the page
 * body for readers and engines alike.
 */
export function FaqSection({
  items,
  title = "Frequently asked questions",
  id = "faq",
}: {
  items: readonly FaqItem[];
  title?: string;
  id?: string;
}) {
  if (items.length === 0) return null;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="font-heading text-2xl font-bold tracking-tight">
        {title}
      </h2>
      <div className="divide-y divide-border rounded-2xl border border-border bg-card">
        {items.map((item, index) => (
          <div key={`${item.question}-${index}`} className="px-5 py-4">
            <h3 className="font-heading text-base font-bold">
              {item.question}
            </h3>
            <div className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              {item.answer}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
