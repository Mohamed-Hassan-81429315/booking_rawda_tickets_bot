import { Loader2 } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";

export function SubmitButton({ busy, children, ...p }: ButtonProps & { busy?: boolean }) {
  return (
    <Button {...p} disabled={busy || p.disabled}>
      {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </Button>
  );
}
