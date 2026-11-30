import type { ReactNode } from "react";

type Props = { title: string; children: ReactNode; className?: string };

/**
 * Fixed-height column: the title stays put, only the list scrolls.
 * In an RTL document the native scrollbar sits on the LEFT of the cards.
 * If your layout wrapper adds padding, pass e.g. className="h-[calc(100dvh-3rem)]".
 */
export function ScrollPane({ title, children, className = "" }: Props) {
  return (
    <section className={`mx-auto flex h-dvh w-full max-w-xl flex-col overflow-hidden ${className}`}>
      <h1 className="shrink-0 pb-4 pt-8 text-2xl font-bold">{title}</h1>
      <div dir="rtl" className="thin-scroll min-h-0 flex-1 overflow-y-auto pb-8 pl-3">
        <div className="flex flex-col gap-4">{children}</div>
      </div>
    </section>
  );
}
