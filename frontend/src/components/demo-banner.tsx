"use client";
import { FlaskConical } from "lucide-react";
import { useMeta } from "@/hooks/use-api";

/** Shown whenever slots and permits are simulated, so nobody mistakes them for real Nusuk data. */
export function DemoBanner() {
  const { data } = useMeta();
  if (!data?.demo) return null;
  return (
    <div role="status" className="flex items-start gap-2 border-b border-border bg-accent px-4 py-2 text-sm text-accent-foreground">
      <FlaskConical className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <p>
        <b>وضع تجريبي:</b> المواعيد والتصاريح هنا محاكاة وليست من نسك، ولا تصلح للدخول إلى الروضة الشريفة. يتطلب الربط الفعلي واجهة تكامل مصرّحًا بها.
      </p>
    </div>
  );
}
