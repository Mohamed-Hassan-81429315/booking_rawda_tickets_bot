"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, apiBlob } from "@/lib/api";
import type { Account, Notification, Permit, Slot, Watch } from "@/lib/types";

const inv = (qc: ReturnType<typeof useQueryClient>, ...keys: string[]) => () =>
  Promise.all(keys.map((k) => qc.invalidateQueries({ queryKey: [k] })));

export const useMe = () => useQuery({ queryKey: ["me"], queryFn: () => api<{ id: number; email: string; full_name: string | null }>("/auth/me") });
/** A background check may finish a moment after the request returns, so refresh once now and once shortly after. */
const refreshSoon = (qc: ReturnType<typeof useQueryClient>) => () => {
  const run = () => Promise.all(["watches", "permits", "notifications", "slots"].map((k) => qc.invalidateQueries({ queryKey: [k] })));
  setTimeout(run, 2500);
  return run();
};

export const useAccounts = () => useQuery({ queryKey: ["accounts"], queryFn: () => api<Account[]>("/accounts") });
export const useWatches = () => useQuery({ queryKey: ["watches"], queryFn: () => api<Watch[]>("/watches"), refetchInterval: 5000 });
export const usePermits = () =>
  useQuery({
    queryKey: ["permits"],
    queryFn: () => api<Permit[]>("/permits"),
    refetchInterval: 5000,
    retry: 2,
  });
export const useNotifications = () =>
  useQuery({ queryKey: ["notifications"], queryFn: () => api<Notification[]>("/notifications"), refetchInterval: 15000 });

export const useSlots = (accountId: number | null, from: string, to: string) =>
  useQuery({
    queryKey: ["slots", accountId, from, to],
    queryFn: () => api<Slot[]>(`/slots?account_id=${accountId}&date_from=${from}&date_to=${to}`),
    enabled: accountId !== null && from <= to,
    retry: false,
    refetchInterval: accountId !== null ? 5000 : false,
  });

export function useCreateAccount() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (b: { label: string; identifier: string }) => api<Account>("/accounts", "POST", b), onSuccess: inv(qc, "accounts") });
}
export function useDeleteAccount() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: number) => api(`/accounts/${id}`, "DELETE"), onSuccess: inv(qc, "accounts", "watches") });
}
export const useStartLogin = () => useMutation({ mutationFn: (id: number) => api(`/accounts/${id}/login/start`, "POST") });
export function useVerifyLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: number; otp: string }) => api<Account>(`/accounts/${v.id}/login/verify`, "POST", { otp: v.otp }),
    onSuccess: inv(qc, "accounts"),
  });
}
export function useCreateWatch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (b: { account_id: number; date_from: string; date_to: string; period: string; visitors: number; auto_book: boolean; email_on_booking: boolean; email_on_slot_found: boolean }) =>
      api<Watch>("/watches", "POST", b),
    onSuccess: refreshSoon(qc),
  });
}
export function useUpdateWatch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: number; patch: Partial<Pick<Watch, "is_active" | "auto_book">> }) => api<Watch>(`/watches/${v.id}`, "PATCH", v.patch),
    onSuccess: refreshSoon(qc),
  });
}
export function useCheckWatch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api<Watch>(`/watches/${id}/check`, "POST"),
    onSuccess: inv(qc, "watches", "permits", "notifications", "slots"),
  });
}
export function useDeleteWatch() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: number) => api(`/watches/${id}`, "DELETE"), onSuccess: inv(qc, "watches") });
}
export function useBook() {
  const qc = useQueryClient();
  const refresh = inv(qc, "permits", "notifications", "accounts", "slots", "watches");
  return useMutation({
    mutationFn: (b: { account_id: number; slot_id: string; date: string; period: string; visitors: number }) => api<Permit>("/permits/book", "POST", b),
    onSuccess: (permit) => {
      qc.setQueriesData<Slot[]>({ queryKey: ["slots"] }, (slots) =>
        slots?.map((slot) => (
          slot.date === permit.slot_date && slot.period === permit.slot_period
            ? { ...slot, capacity_left: Math.max(0, slot.capacity_left - permit.visitors) }
            : slot
        )),
      );
      return refresh();
    },
  });
}
export function useReadMany() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ids: number[]) => Promise.all(ids.map((id) => api(`/notifications/${id}/read`, "POST"))),
    onSuccess: inv(qc, "notifications"),
  });
}
export function useReadAll() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: () => api("/notifications/read-all", "POST"), onSuccess: inv(qc, "notifications") });
}
export function useDeleteNotifications() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: () => api("/notifications", "DELETE"), onSuccess: inv(qc, "notifications") });
}
export const useQrBlob = (id: number, enabled: boolean) =>
  useQuery({ queryKey: ["qr", id], queryFn: async () => URL.createObjectURL(await apiBlob(`/permits/${id}/qr`)), enabled, staleTime: Infinity });
