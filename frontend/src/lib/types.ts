export type Account = { id: number; label: string; identifier: string; status: "pending" | "active" | "expired"; session_expires_at: string | null };
export type Watch = { id: number; account_id: number; date_from: string; date_to: string; period: string; visitors: number; auto_book: boolean; email_on_booking: boolean; email_on_slot_found: boolean; is_active: boolean; last_checked_at: string | null; last_error: string | null; permit_id: number | null; permit_count: number };
export type Slot = { id: string; date: string; period: string; capacity_left: number };
export type Permit = { id: number; account_id: number; reference: string; slot_date: string; slot_period: string; visitors: number; status: string; source: string; has_qr: boolean; created_at: string };
export type Notification = { id: number; kind: string; message: string; payload: Record<string, unknown> | null; is_read: boolean; created_at: string };
