"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/store/auth";

/** Send already-signed-in users straight to the dashboard. */
export function useRedirectIfAuthed() {
  const token = useAuth((s) => s.token);
  const router = useRouter();
  useEffect(() => {
    if (token) router.replace("/dashboard");
  }, [token, router]);
}
