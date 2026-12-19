import { useState } from "react";
import {
  api,
  type AdherenceSummary,
  type Medicine,
  type SymptomAlert,
} from "../api";

interface FamilyViewProps {
  medicines: Medicine[];
  adherence: AdherenceSummary | null;
  alerts: SymptomAlert[];
  onRefresh: () => Promise<void>;
}

function formatAlert(category: string, text: string) {
  const categoryMap: Record<string, { label: string; dot: string; badge: string }> = {
    symptom: {
      label: "Symptom Reported",
      dot: "bg-[#DC2626]",
      badge: "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]",
    },
    missed_dose: {
      label: "Missed Dose",
      dot: "bg-[#DC2626]",
      badge: "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]",
    },
    double_dose_attempt: {
      label: "Double Dose Blocked",
      dot: "bg-[#D97706]",
      badge: "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]",
    },
    low_stock: {
      label: "Low Stock",
      dot: "bg-[#D97706]",
      badge: "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]",
    },
  };

  const meta = categoryMap[category] || {
    label: category.replace(/_/g, " "),
    dot: "bg-[#6B7280]",
    badge: "border-[#E5E7EB] bg-white text-[#374151]",
  };

  let langTag: string | null = null;
  let cleanText = text;
  const match = text.match(/^\[(EN|HI|TE)\]\s*(.*)$/i);
  if (match) {
    const code = match[1].toUpperCase();
    langTag = code === "HI" ? "Hindi" : code === "TE" ? "Telugu" : "English";
    cleanText = match[2];
  }

  return { ...meta, langTag, cleanText };
}

export function FamilyView({
  medicines,
  adherence,
  alerts,
  onRefresh,
}: FamilyViewProps) {
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState("");
  const [purpose, setPurpose] = useState("");
  const [look, setLook] = useState("");
  const [timesStr, setTimesStr] = useState("08:00, 20:00");
  const [food, setFood] = useState("after food");
  const [count, setCount] = useState(30);
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);
  const [tickStatus, setTickStatus] = useState<string | null>(null);

  async function handleAddMedicine(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !purpose.trim()) return;
    setSaving(true);
    try {
      const times = timesStr
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      await api.createMedicine({
        name: name.trim(),
        purpose: purpose.trim(),
        look: look.trim() || "tablet",
        times: times.length ? times : ["08:00"],
        food,
        count: Number(count) || 10,
      });
      setName("");
      setPurpose("");
      setLook("");
      setShowAdd(false);
      await onRefresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    await api.deleteMedicine(id);
    await onRefresh();
  }

  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
      <section className="pb-10">
        <p className="text-xs font-semibold tracking-[0.16em] text-[#6B7280] uppercase">
          01 / Adherence & Completion
        </p>
        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-4">
          <h2 className="font-editorial text-4xl font-semibold text-[#111827]">
            {adherence ? `${adherence.adherence_pct}%` : "100%"} Overall Adherence
          </h2>
          {adherence && (
            <p className="text-sm text-[#4B5563]">
              {adherence.taken} of {adherence.total_scheduled} doses taken ·{" "}
              <span className="text-[#B91C1C]">{adherence.missed} missed</span> ·{" "}
              {adherence.pending} pending
            </p>
          )}
        </div>

        {adherence && (
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-7">
            {adherence.daily.map((day) => {
              const label = new Date(`${day.date}T00:00:00`).toLocaleDateString("en-US", {
                weekday: "short",
              });
              const color =
                day.missed > 0
                  ? "bg-[#DC2626]"
                  : day.total_scheduled === 0
                  ? "bg-[#D1D5DB]"
                  : "bg-[#15803D]";
              return (
                <div key={day.date} className="text-left">
                  <div className="flex items-center justify-between text-xs text-[#4B5563]">
                    <span className="font-semibold text-[#111827]">{label}</span>
                    <span>
                      {day.taken}/{day.total_scheduled}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full rounded-full bg-[#E5E7EB]">
                    <div
                      className={`h-1.5 rounded-full ${color}`}
                      style={{ width: `${day.total_scheduled ? day.adherence_pct : 100}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="border-t border-[#E5E7EB] py-10">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold tracking-[0.16em] text-[#6B7280] uppercase">
              02 / Current Medications & Stock
            </p>
            <h2 className="font-editorial mt-1 text-3xl font-semibold text-[#111827]">
              Active Medications
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowAdd(!showAdd)}
            className="rounded-lg border border-[#15803D] px-4 py-2 text-sm font-semibold text-[#15803D] hover:bg-[#F0FDF4]"
          >
            {showAdd ? "Close Form" : "+ Add New Medicine"}
          </button>
        </div>

        {showAdd && (
          <form
            onSubmit={handleAddMedicine}
            className="mt-6 grid grid-cols-1 gap-4 rounded-xl border border-[#E5E7EB] bg-white p-5 sm:grid-cols-3"
          >
            <input
              required
              placeholder="Medicine name (e.g., Metformin 500 mg)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="Purpose (e.g., Blood Sugar)"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              className="rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm"
            />
            <input
              placeholder="Tablet look (e.g., White round)"
              value={look}
              onChange={(e) => setLook(e.target.value)}
              className="rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm"
            />
            <input
              placeholder="Times (comma-separated, e.g., 08:00, 20:00)"
              value={timesStr}
              onChange={(e) => setTimesStr(e.target.value)}
              className="rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm"
            />
            <select
              value={food}
              onChange={(e) => setFood(e.target.value)}
              className="rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm"
            >
              <option value="after food">After food</option>
              <option value="before food">Before food</option>
              <option value="with food">With food</option>
            </select>
            <div className="flex gap-2">
              <input
                type="number"
                min={1}
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
                className="w-24 rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={saving}
                className="flex-1 rounded-lg bg-[#15803D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#166534]"
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          </form>
        )}

        <div className="mt-6 divide-y divide-[#E5E7EB]">
          {medicines.length === 0 ? (
            <p className="py-6 text-sm text-[#6B7280]">
              No medicines added yet. Click “+ Add New Medicine” above to register one.
            </p>
          ) : (
            medicines.map((med) => {
              const lowStock = med.days_remaining <= 5;
              return (
                <div
                  key={med.id}
                  className="flex flex-wrap items-center justify-between gap-4 py-4"
                >
                  <div>
                    <p className="text-base font-semibold text-[#111827]">
                      {med.name}{" "}
                      <span className="font-normal text-[#6B7280]">
                        · {med.purpose} · {med.times.join(", ")} · {med.food}
                      </span>
                    </p>
                    <p className="mt-0.5 text-sm text-[#4B5563]">
                      {med.count} tablets remaining ({med.days_remaining} days left)
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                        lowStock
                          ? "border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C]"
                          : "border-[#E5E7EB] bg-white text-[#374151]"
                      }`}
                    >
                      {lowStock
                        ? `Low Stock — ${med.days_remaining}d`
                        : `Healthy Stock — ${med.days_remaining}d`}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDelete(med.id)}
                      className="text-xs text-[#9CA3AF] hover:text-[#B91C1C]"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      <section className="border-t border-[#E5E7EB] pt-10">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold tracking-[0.16em] text-[#6B7280] uppercase">
              03 / Recent Alerts & Logs
            </p>
            <h2 className="font-editorial mt-1 text-3xl font-semibold text-[#111827]">
              Activity & Alerts
            </h2>
          </div>
          <button
            type="button"
            disabled={checking}
            onClick={async () => {
              setChecking(true);
              setTickStatus(null);
              try {
                const res = await api.tickReminders();
                await onRefresh();
                const total =
                  res.due_reminders.length +
                  res.escalated_missed.length +
                  res.new_medicines.length;
                setTickStatus(
                  total === 0
                    ? `Checked at ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} — all due doses are already confirmed or not yet due.`
                    : `Checked: ${res.due_reminders.length} due reminder(s), ${res.escalated_missed.length} missed dose escalation(s).`
                );
              } catch (err) {
                setTickStatus(
                  err instanceof Error ? err.message : "Reminder check failed."
                );
              } finally {
                setChecking(false);
              }
            }}
            className="rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-1.5 text-xs font-medium text-[#374151] hover:bg-[#F3F4F6] disabled:opacity-50"
          >
            {checking ? "Checking..." : "Run Reminder Check Now"}
          </button>
        </div>

        {tickStatus && (
          <p className="mt-3 rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs text-[#374151]">
            {tickStatus}
          </p>
        )}

        <div className="mt-6 divide-y divide-[#E5E7EB]">
          {alerts.length === 0 ? (
            <p className="py-6 text-sm text-[#6B7280]">No alerts recorded.</p>
          ) : (
            alerts.map((alert) => {
              const info = formatAlert(alert.category, alert.text);
              return (
                <div key={alert.id} className="flex items-center gap-3 py-3.5">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${info.dot}`} />
                  <div className="flex flex-1 flex-wrap items-center gap-2 text-sm">
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-wide ${info.badge}`}
                    >
                      {info.label}
                    </span>
                    {info.langTag && (
                      <span className="rounded-md border border-[#E5E7EB] bg-[#F9FAFB] px-1.5 py-0.5 text-[11px] text-[#4B5563]">
                        {info.langTag}
                      </span>
                    )}
                    <span className="text-[#374151]">{info.cleanText}</span>
                  </div>
                  <span className="shrink-0 text-xs text-[#9CA3AF]">
                    {new Date(alert.created_at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </section>
    </main>
  );
}