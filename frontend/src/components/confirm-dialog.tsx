"use client";
import { Bot, TriangleAlert } from "lucide-react";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";

type Props = {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  busy?: boolean;
  busyLabel?: string;
  tone?: "destructive" | "default";
  onConfirm: () => void;
  onCancel: () => void;
};

/** Modal confirmation built on the native <dialog>: focus trap, Esc to close and screen-reader semantics come for free. */
export function ConfirmDialog({ open, title, description, confirmLabel, cancelLabel = "إلغاء", busy, busyLabel = "جارٍ التنفيذ…", tone = "destructive", onConfirm, onCancel }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="confirm-title"
      aria-describedby="confirm-desc"
      onCancel={(e) => { e.preventDefault(); if (!busy) onCancel(); }}
      onClick={(e) => { if (e.target === ref.current && !busy) onCancel(); }}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-lg border border-border bg-card p-0 text-foreground shadow-xl backdrop:bg-black/50 backdrop:backdrop-blur-[2px]"
    >
      {open && (
        <div className="animate-fade-up p-6">
          <div className={`mb-4 grid h-11 w-11 place-items-center rounded-full ${tone === "destructive" ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary"}`}>
            {tone === "destructive" ? <TriangleAlert className="h-5 w-5" aria-hidden /> : <Bot className="h-5 w-5" aria-hidden />}
          </div>
          <h2 id="confirm-title" className="text-lg font-semibold">{title}</h2>
          <p id="confirm-desc" className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{description}</p>
          <div className="mt-6 flex justify-end gap-2">
            <Button variant="outline" autoFocus disabled={busy} onClick={onCancel}>{cancelLabel}</Button>
            <Button variant={tone === "destructive" ? "destructive" : "default"} disabled={busy} onClick={onConfirm}>{busy ? busyLabel : confirmLabel}</Button>
          </div>
        </div>
      )}
    </dialog>
  );
}
