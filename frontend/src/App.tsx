import { useCallback, useEffect, useState } from "react";
import {
  api,
  type AdherenceSummary,
  type Lang,
  type Medicine,
  type SymptomAlert,
} from "./api";
import { ElderView } from "./components/ElderView";
import { FamilyView } from "./components/FamilyView";

export function App() {
  const [view, setView] = useState<"elder" | "family">("elder");
  const [lang, setLang] = useState<Lang>("en");
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [adherence, setAdherence] = useState<AdherenceSummary | null>(null);
  const [alerts, setAlerts] = useState<SymptomAlert[]>([]);
  const [error, setError] = useState<string | null>(null);

  const refreshAll = useCallback(async () => {
    try {
      const [meds, adh, al] = await Promise.all([
        api.listMedicines(),
        api.getAdherence(7),
        api.listAlerts(),
      ]);
      setMedicines(meds);
      setAdherence(adh);
      setAlerts(al);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Cannot reach Dawai Saathi API at http://127.0.0.1:8000"
      );
    }
  }, []);

  useEffect(() => {
    refreshAll();
    const timer = setInterval(refreshAll, 30000);
    return () => clearInterval(timer);
  }, [refreshAll]);

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#111827]">
      <header className="border-b border-[#E5E7EB] px-6 py-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <div className="flex items-center gap-2.5 text-sm font-semibold tracking-wide">
            <span
              className={`h-2 w-2 rounded-full ${
                error ? "bg-[#D97706]" : "bg-[#15803D]"
              }`}
              title={error ? "Backend offline" : "Synced with API"}
            />
            <span>DAWAI SAATHI</span>
            <span className="text-[#9CA3AF]">·</span>
            <span className="font-normal text-[#4B5563]">
              {view === "elder" ? "Elder Care" : "Family Caregiver Portal"}
            </span>
          </div>

          <div className="flex items-center gap-3 text-sm">
            {(
              [
                { code: "en", label: "EN" },
                { code: "hi", label: "हि" },
                { code: "te", label: "తె" },
              ] as const
            ).map((item, idx) => (
              <span key={item.code} className="flex items-center gap-3">
                {idx > 0 && <span className="text-[#D1D5DB]">|</span>}
                <button
                  type="button"
                  onClick={() => setLang(item.code)}
                  className={
                    lang === item.code
                      ? "font-bold text-[#111827]"
                      : "text-[#6B7280] hover:text-[#111827]"
                  }
                >
                  {item.label}
                </button>
              </span>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setView(view === "elder" ? "family" : "elder")}
            className="text-sm font-medium text-[#374151] hover:text-[#111827]"
          >
            {view === "elder" ? "Family View →" : "← Elder View"}
          </button>
        </div>
      </header>

      {error && (
        <div className="border-b border-[#FECACA] bg-[#FEF2F2] px-6 py-2.5 text-center text-xs text-[#991B1B]">
          Backend connection notice: {error} — make sure FastAPI is running on port 8000.
        </div>
      )}

      {view === "elder" ? (
        <ElderView lang={lang} medicines={medicines} onRefresh={refreshAll} />
      ) : (
        <FamilyView
          medicines={medicines}
          adherence={adherence}
          alerts={alerts}
          onRefresh={refreshAll}
        />
      )}
    </div>
  );
}

export default App;