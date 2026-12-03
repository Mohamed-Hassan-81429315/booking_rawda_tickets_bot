"use client";
import { Eye, EyeOff } from "lucide-react";
import * as React from "react";
import { Input } from "@/components/ui/input";
import { useLocale } from "@/lib/locale";

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> & {
  /** Optional controlled visibility (otherwise the field manages it). */
  visible?: boolean;
  onVisibleChange?: (v: boolean) => void;
};

export const PasswordInput = React.forwardRef<HTMLInputElement, Props>(({ className, onKeyUp, onKeyDown, onBlur, visible: visibleProp, onVisibleChange, ...props }, ref) => {
  const { t } = useLocale();
  const [inner, setInner] = React.useState(false);
  const visible = visibleProp ?? inner;
  const setVisible = (v: boolean) => (onVisibleChange ? onVisibleChange(v) : setInner(v));
  const [caps, setCaps] = React.useState(false);
  const track = (e: React.KeyboardEvent<HTMLInputElement>) => setCaps(e.getModifierState("CapsLock"));

  return (
    <div>
      <div className="relative">
        <Input
          ref={ref}
          dir="ltr"
          type={visible ? "text" : "password"}
          className={`pl-3 pr-11 text-left ${className ?? ""}`}
          onKeyUp={(e) => { track(e); onKeyUp?.(e); }}
          onKeyDown={(e) => { track(e); onKeyDown?.(e); }}
          onBlur={(e) => { setCaps(false); onBlur?.(e); }}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          aria-label={visible ? t("إخفاء كلمة المرور") : t("إظهار كلمة المرور")}
          aria-pressed={visible}
          className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-md text-muted-foreground transition-colors hover:text-foreground"
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {caps && <p role="status" className="mt-1 text-xs text-accent-foreground">{t("زر Caps Lock مفعّل")}</p>}
    </div>
  );
});
PasswordInput.displayName = "PasswordInput";
