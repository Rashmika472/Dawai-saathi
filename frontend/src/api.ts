const API_BASE = "http://127.0.0.1:8000";

export type Lang = "en" | "hi" | "te";

export interface Medicine {
  id: number;
  name: string;
  purpose: string;
  look: string;
  times: string[];
  food: string;
  count: number;
  days_remaining: number;
  is_new: boolean;
}

export interface MedicineCreate {
  name: string;
  purpose: string;
  look: string;
  times: string[];
  food: string;
  count: number;
}

export interface DialogResponse {
  intent: string;
  reply: string;
  lang: Lang;
  action_taken?: string | null;
  pending_medicine_id?: number | null;
  pending_slot?: string | null;
  data?: Record<string, unknown> | null;
}

export interface DailyAdherencePoint {
  date: string;
  total_scheduled: number;
  taken: number;
  missed: number;
  pending: number;
  adherence_pct: number;
}

export interface AdherenceSummary {
  days: number;
  total_scheduled: number;
  taken: number;
  missed: number;
  pending: number;
  adherence_pct: number;
  daily: DailyAdherencePoint[];
}

export interface SymptomAlert {
  id: number;
  category: string;
  text: string;
  created_at: string;
}

export interface DueReminderItem {
  dose_event_id: number;
  medicine_id: number;
  name: string;
  scheduled_slot: string;
  attempt: number;
  food: string;
  look: string;
}

export interface TickResponse {
  checked_at: string;
  new_medicines: {
    medicine_id: number;
    name: string;
    purpose: string;
    look: string;
    food: string;
  }[];
  due_reminders: DueReminderItem[];
  escalated_missed: {
    dose_event_id: number;
    medicine_id: number;
    name: string;
    scheduled_slot: string;
  }[];
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(detail || `HTTP ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  listMedicines: () => request<Medicine[]>("/medicines"),
  createMedicine: (payload: MedicineCreate) =>
    request<Medicine>("/medicines", { method: "POST", body: JSON.stringify(payload) }),
  deleteMedicine: (id: number) =>
    request<void>(`/medicines/${id}`, { method: "DELETE" }),
  confirmDose: (medicineId: number, scheduledSlot: string, confirmed = true) =>
    request<{
      status: string;
      remaining_count: number;
      days_remaining: number;
      low_stock_alert: boolean;
      double_dose_blocked: boolean;
    }>("/doses/confirm", {
      method: "POST",
      body: JSON.stringify({
        medicine_id: medicineId,
        scheduled_slot: scheduledSlot,
        confirmed,
      }),
    }),
  tickReminders: () => request<TickResponse>("/doses/tick", { method: "POST" }),
  resolveDialog: (
    utterance: string,
    lang: Lang,
    pendingMedicineId?: number | null,
    pendingSlot?: string | null
  ) =>
    request<DialogResponse>("/dialog/resolve", {
      method: "POST",
      body: JSON.stringify({
        utterance,
        lang,
        pending_medicine_id: pendingMedicineId ?? null,
        pending_slot: pendingSlot ?? null,
      }),
    }),
  getAdherence: (days = 7) => request<AdherenceSummary>(`/adherence?days=${days}`),
  listAlerts: () => request<SymptomAlert[]>("/alerts"),
  reportSymptom: (text: string) =>
    request<SymptomAlert>("/alerts/symptom", {
      method: "POST",
      body: JSON.stringify({ category: "symptom", text }),
    }),
};