import { useCallback, useEffect, useRef, useState } from "react";
import { api, type Lang, type Medicine } from "../api";

interface ElderViewProps {
  lang: Lang;
  medicines: Medicine[];
  onRefresh: () => Promise<void>;
}

const COPY: Record<
  Lang,
  {
    dueLabel: string;
    allDoneTitle: string;
    allDoneSub: string;
    tapToSpeak: string;
    listening: string;
    yesTookIt: string;
    unwell: string;
    promptPlaceholder: string;
    askNext: string;
    askStock: string;
    capabilityHint: string;
    safetyNote: string;
    speechLocale: string;
    checkInPrompt: (name: string, slot: string, food: string) => string;
    newMedPrompt: (name: string, purpose: string, look: string) => string;
  }
> = {
  en: {
    dueLabel: "NEXT MEDICINE DUE",
    allDoneTitle: "All medicines for now are complete",
    allDoneSub: "Tap the microphone anytime to check your schedule or remaining tablets.",
    tapToSpeak: "Tap to speak",
    listening: "Listening — say Yes if taken...",
    yesTookIt: "YES, I TOOK IT",
    unwell: "I feel unwell / Report symptom",
    promptPlaceholder: "Or type what you want to say...",
    askNext: "What is my next medicine?",
    askStock: "How many tablets are left?",
    capabilityHint: "Say: “Yes, taken” · “Next medicine” · “Tablets left” · “I feel dizzy”",
    safetyNote: "Reminder & tracking assistant only — not medical advice. Call your doctor for emergencies.",
    speechLocale: "en-IN",
    checkInPrompt: (name, slot, food) =>
      `Hello! It is time for your ${slot} medicine, ${name}, ${food}. Did you take it?`,
    newMedPrompt: (name, purpose, look) =>
      `A new medicine was added: ${name} for ${purpose}. It looks like a ${look}.`,
  },
  hi: {
    dueLabel: "अगली दवा का समय",
    allDoneTitle: "अभी की सभी दवाइयां पूरी हो गई हैं",
    allDoneSub: "अगली दवा या बची हुई गोलियां पूछने के लिए माइक दबाएं।",
    tapToSpeak: "बोलने के लिए दबाएं",
    listening: "सुन रहा हूँ — लेने पर 'हाँ' बोलें...",
    yesTookIt: "हाँ, मैंने ले ली",
    unwell: "तबीयत ठीक नहीं है / लक्षण बताएं",
    promptPlaceholder: "या यहाँ लिखें...",
    askNext: "अगली दवा क्या है?",
    askStock: "कितनी गोलियां बची हैं?",
    capabilityHint: "बोलें: “हाँ, ले ली” · “अगली दवा” · “कितनी गोलियां बची हैं” · “चक्कर आ रहे हैं”",
    safetyNote: "यह केवल दवा अनुस्मारक सहायक है, चिकित्सीय सलाह नहीं। आपात स्थिति में डॉक्टर से संपर्क करें।",
    speechLocale: "hi-IN",
    checkInPrompt: (name, slot, food) =>
      `नमस्ते! आपकी ${slot} की दवा ${name}, ${food} लेने का समय हो गया है। क्या आपने दवा ले ली?`,
    newMedPrompt: (name, purpose, look) =>
      `नई दवा जोड़ी गई है: ${name}, ${purpose} के लिए। यह ${look} जैसी दिखती है।`,
  },
  te: {
    dueLabel: "తదుపరి వేసుకోవాల్సిన మందు",
    allDoneTitle: "ఇప్పటివరకు వేసుకోవాల్సిన మందులు పూర్తయ్యాయి",
    allDoneSub: "తదుపరి మందు లేదా మిగిలిన మాత్రల కోసం మైక్ నొక్కండి.",
    tapToSpeak: "మాట్లాడడానికి నొక్కండి",
    listening: "వింటున్నాను — వేసుకుంటే 'అవును' అని చెప్పండి...",
    yesTookIt: "అవును, వేసుకున్నాను",
    unwell: "ఆరోగ్యం బాగోలేదు / లక్షణం చెప్పండి",
    promptPlaceholder: "లేదా ఇక్కడ టైప్ చేయండి...",
    askNext: "తదుపరి మందు ఏంటి?",
    askStock: "ఎన్ని మాత్రలు మిగిలాయి?",
    capabilityHint: "చెప్పండి: “అవును వేసుకున్నా” · “తదుపరి మందు” · “ఎన్ని మాత్రలు ఉన్నాయి” · “కళ్ళు తిరుగుతున్నాయి”",
    safetyNote: "ఇది మందుల గుర్తుచేసే సహాయకం మాత్రమే, వైద్య సలహా కాదు. అత్యవసర పరిస్థితుల్లో డాక్టర్‌ను సంప్రదించండి.",
    speechLocale: "te-IN",
    checkInPrompt: (name, slot, food) =>
      `నమస్కారం! మీ ${slot} మందు ${name}, ${food} వేసుకునే సమయం అయింది. మీరు మందు వేసుకున్నారా?`,
    newMedPrompt: (name, purpose, look) =>
      `కొత్త మందు చేర్చబడింది: ${purpose} కోసం ${name}. ఇది ${look} లాగా ఉంటుంది.`,
  },
};

function computeCountdownLabel(
  slot: string | null,
  now: Date
): { text: string; tone: "upcoming" | "due" | "overdue" } | null {
  if (!slot || !slot.includes(":")) return null;
  const [hh, mm] = slot.split(":").map(Number);
  if (Number.isNaN(hh) || Number.isNaN(mm)) return null;

  const target = new Date(now);
  target.setHours(hh, mm, 0, 0);
  const diffSec = Math.round((target.getTime() - now.getTime()) / 1000);

  if (diffSec > 60) {
    const mins = Math.ceil(diffSec / 60);
    if (mins >= 60) {
      const hrs = Math.floor(mins / 60);
      const remMins = mins % 60;
      return {
        text: remMins > 0 ? `Due in ${hrs}h ${remMins}m` : `Due in ${hrs}h`,
        tone: "upcoming",
      };
    }
    return { text: `Due in ${mins} min${mins === 1 ? "" : "s"}`, tone: "upcoming" };
  }

  if (diffSec >= -300) {
    return { text: "Due right now", tone: "due" };
  }

  const overdueMins = Math.floor(Math.abs(diffSec) / 60);
  return {
    text: `Overdue by ${overdueMins} min${overdueMins === 1 ? "" : "s"}`,
    tone: "overdue",
  };
}

function PillVisual({ look }: { look?: string }) {
  const lower = (look || "").toLowerCase();

  // Detect color
  let bg = "bg-white";
  let border = "border-[#D1D5DB]";
  let line = "bg-[#D1D5DB]";
  if (lower.includes("blue")) {
    bg = "bg-[#DBEAFE]";
    border = "border-[#60A5FA]";
    line = "bg-[#60A5FA]";
  } else if (lower.includes("yellow") || lower.includes("amber")) {
    bg = "bg-[#FEF3C7]";
    border = "border-[#FBBF24]";
    line = "bg-[#FBBF24]";
  } else if (lower.includes("pink") || lower.includes("red")) {
    bg = "bg-[#FCE7F3]";
    border = "border-[#F472B6]";
    line = "bg-[#F472B6]";
  } else if (lower.includes("green")) {
    bg = "bg-[#DCFCE7]";
    border = "border-[#4ADE80]";
    line = "bg-[#4ADE80]";
  }

  // Detect shape
  const isRound = lower.includes("round") || lower.includes("circle");
  const isOval = lower.includes("oval");

  if (isRound) {
    return (
      <div className={`my-6 flex h-20 w-20 items-center justify-center rounded-full border-2 ${bg} ${border} shadow-sm`}>
        <div className={`h-[2px] w-full ${line}`} />
      </div>
    );
  }

  if (isOval) {
    return (
      <div className={`my-6 flex h-14 w-24 items-center justify-center rounded-full border-2 ${bg} ${border} shadow-sm`}>
        <div className={`h-full w-[2px] ${line}`} />
      </div>
    );
  }

  // Default capsule
  return (
    <div className={`my-6 flex h-14 w-28 items-center justify-center overflow-hidden rounded-full border-2 ${border} bg-white shadow-sm`}>
      <div className={`h-full w-1/2 ${bg}`} />
      <div className={`h-full w-[2px] ${line}`} />
      <div className="h-full w-1/2 bg-white" />
    </div>
  );
}

export function ElderView({ lang, medicines, onRefresh }: ElderViewProps) {
  const t = COPY[lang];
  const [pendingMedId, setPendingMedId] = useState<number | null>(null);
  const [pendingSlot, setPendingSlot] = useState<string | null>(null);
  const [replyBanner, setReplyBanner] = useState<string>("");
  const [listening, setListening] = useState(false);
  const [manualText, setManualText] = useState("");
  const [showSymptomBox, setShowSymptomBox] = useState(false);
  const [symptomText, setSymptomText] = useState("");
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState<Date>(() => new Date());
  const announcedKeysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const speakAndListen = useCallback(
    (text: string, autoListenAfter = false, onTranscript?: (spoken: string) => void) => {
      const startMic = () => {
        if (!autoListenAfter || !onTranscript) return;
        const SpeechRec =
          (window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any })
            .SpeechRecognition ||
          (window as unknown as { webkitSpeechRecognition?: new () => any }).webkitSpeechRecognition;
        if (!SpeechRec) {
          setReplyBanner("Voice recognition is not supported in this browser — use Chrome or Edge, or type below.");
          return;
        }

        const startRecognition = (locale: string, allowFallback: boolean) => {
          const recognition = new SpeechRec();
          recognition.lang = locale;
          recognition.interimResults = false;
          recognition.maxAlternatives = 1;
          setListening(true);
          recognition.onresult = (event: any) => {
            const transcript = event.results?.[0]?.[0]?.transcript || "";
            setListening(false);
            if (transcript) onTranscript(transcript);
          };
          recognition.onerror = (event: any) => {
            const errCode = event?.error || "unknown";
            if (allowFallback && locale.includes("-")) {
              startRecognition(locale.split("-")[0], false);
              return;
            }
            setListening(false);
            if (errCode === "not-allowed" || errCode === "service-not-allowed") {
              setReplyBanner("Microphone permission blocked — click the lock/mic icon in the browser address bar to allow access.");
            } else if (errCode === "no-speech") {
              setReplyBanner("No speech detected — tap the mic and speak closer to your microphone.");
            } else if (errCode === "language-not-supported") {
              setReplyBanner(`Speech recognition for ${locale} is unavailable on this browser — you can use the quick buttons or text box below.`);
            } else {
              setReplyBanner(`Voice input error (${errCode}) — try again or type below.`);
            }
          };
          recognition.onend = () => setListening(false);

          try {
            recognition.start();
          } catch (err) {
            setListening(false);
            setReplyBanner(
              err instanceof Error ? err.message : "Could not start microphone."
            );
          }
        };

        startRecognition(t.speechLocale, true);
      };

      if (!("speechSynthesis" in window)) {
        startMic();
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = t.speechLocale;
      utterance.rate = 0.92;
      utterance.onend = startMic;
      utterance.onerror = startMic;
      window.speechSynthesis.speak(utterance);
    },
    [t.speechLocale]
  );

  const handleUtterance = useCallback(
    async (text: string, overrideMedId?: number | null, overrideSlot?: string | null) => {
      if (!text.trim()) return;
      setBusy(true);
      try {
        const res = await api.resolveDialog(
          text,
          lang,
          overrideMedId !== undefined ? overrideMedId : pendingMedId,
          overrideSlot !== undefined ? overrideSlot : pendingSlot
        );
        setReplyBanner(res.reply);
        speakAndListen(res.reply, false);
        if (res.pending_medicine_id) setPendingMedId(res.pending_medicine_id);
        if (res.pending_slot) setPendingSlot(res.pending_slot);
        if (res.action_taken === "dose_confirmed" || res.action_taken === "symptom_alert_created") {
          await onRefresh();
        }
      } finally {
        setBusy(false);
      }
    },
    [lang, onRefresh, pendingMedId, pendingSlot, speakAndListen]
  );

  useEffect(() => {
    let active = true;
    api
      .resolveDialog("what is my next medicine", lang)
      .then((res) => {
        if (!active) return;
        setPendingMedId(res.pending_medicine_id ?? null);
        setPendingSlot(res.pending_slot ?? null);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [lang, medicines]);

  const runProactiveCheckIn = useCallback(
    async (forceSpeak = false) => {
      try {
        const tick = await api.tickReminders();

        if (tick.new_medicines.length > 0) {
          const nm = tick.new_medicines[0];
          const prompt = t.newMedPrompt(nm.name, nm.purpose, nm.look || "tablet");
          setReplyBanner(prompt);
          speakAndListen(prompt, false);
          await onRefresh();
          return;
        }

        if (tick.due_reminders.length > 0) {
          const due = tick.due_reminders[0];
          const dedupeKey = `${due.dose_event_id}-${due.attempt}`;
          setPendingMedId(due.medicine_id);
          setPendingSlot(due.scheduled_slot);

          if (forceSpeak || !announcedKeysRef.current.has(dedupeKey)) {
            announcedKeysRef.current.add(dedupeKey);
            const prompt = t.checkInPrompt(due.name, due.scheduled_slot, due.food);
            setReplyBanner(prompt);
            speakAndListen(prompt, true, (spoken) =>
              handleUtterance(spoken, due.medicine_id, due.scheduled_slot)
            );
          }
          return;
        }

        if (forceSpeak) {
          const fallbackMed = medicines.find((m) => m.id === pendingMedId) || medicines[0];
          const fallbackSlot = pendingSlot || fallbackMed?.times?.[0];
          if (fallbackMed && fallbackSlot) {
            setPendingMedId(fallbackMed.id);
            setPendingSlot(fallbackSlot);
            const prompt = t.checkInPrompt(fallbackMed.name, fallbackSlot, fallbackMed.food);
            setReplyBanner(prompt);
            speakAndListen(prompt, true, (spoken) =>
              handleUtterance(spoken, fallbackMed.id, fallbackSlot)
            );
          }
        }
      } catch {
        // Ignore transient errors during background polling
      }
    },
    [handleUtterance, medicines, onRefresh, pendingMedId, pendingSlot, speakAndListen, t]
  );

  useEffect(() => {
    runProactiveCheckIn(false);
    const interval = setInterval(() => runProactiveCheckIn(false), 30000);
    return () => clearInterval(interval);
  }, [runProactiveCheckIn]);

  const activeMed = pendingMedId
    ? medicines.find((m) => m.id === pendingMedId) ?? null
    : null;
  const activeSlot = activeMed ? pendingSlot : null;
  const countdown = computeCountdownLabel(activeSlot, now);

  function handleVoiceTap() {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => any }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setReplyBanner("Voice recognition is not supported in this browser — use Chrome or Edge, or type below.");
      return;
    }

    const startRecognition = (locale: string, allowFallback: boolean) => {
      const recognition = new SpeechRec();
      recognition.lang = locale;
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      setListening(true);
      recognition.onresult = (event: any) => {
        const transcript = event.results?.[0]?.[0]?.transcript || "";
        setListening(false);
        if (transcript) {
          handleUtterance(transcript);
        } else {
          setReplyBanner("Did not catch that — please tap the mic and speak clearly.");
        }
      };

      recognition.onerror = (event: any) => {
        const errCode = event?.error || "unknown";
        if (allowFallback && locale.includes("-")) {
          startRecognition(locale.split("-")[0], false);
          return;
        }
        setListening(false);
        if (errCode === "not-allowed" || errCode === "service-not-allowed") {
          setReplyBanner("Microphone permission blocked — click the lock/mic icon in the browser address bar to allow access.");
        } else if (errCode === "no-speech") {
          setReplyBanner("No speech detected — tap the mic and speak closer to your microphone.");
        } else if (errCode === "language-not-supported") {
          setReplyBanner(`Speech recognition for ${locale} is unavailable on this browser — you can use the quick buttons or text box below.`);
        } else {
          setReplyBanner(`Voice input error (${errCode}) — try again or type below.`);
        }
      };

      recognition.onend = () => setListening(false);

      try {
        recognition.start();
      } catch (err) {
        setListening(false);
        setReplyBanner(
          err instanceof Error ? err.message : "Could not start microphone."
        );
      }
    };

    startRecognition(t.speechLocale, true);
  }

  async function handleConfirmDose() {
    if (!activeMed || !activeSlot) return;
    setBusy(true);
    try {
      const res = await api.confirmDose(activeMed.id, activeSlot, true);
      const msg = res.double_dose_blocked
        ? `Duplicate confirmation prevented — ${activeSlot} was already recorded today.`
        : `Recorded! ${res.remaining_count} tablets remaining (${res.days_remaining} days left).`;
      setReplyBanner(msg);
      speakAndListen(msg, false);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleReportSymptom() {
    if (!symptomText.trim()) return;
    setBusy(true);
    try {
      await api.reportSymptom(`[${lang.toUpperCase()}] ${symptomText.trim()}`);
      const msg =
        "Your caregiver has been alerted immediately. Please sit down, rest, and contact a doctor if symptoms continue.";
      setReplyBanner(msg);
      speakAndListen(msg, false);
      setSymptomText("");
      setShowSymptomBox(false);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-[calc(100vh-73px)] max-w-2xl flex-col items-center justify-center px-6 py-10 text-center">
      {activeMed && activeSlot ? (
        <>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <p className="text-xs font-semibold tracking-[0.18em] text-[#6B7280] uppercase">
              {t.dueLabel}
            </p>
            {countdown && (
              <span
                className={`rounded-full px-3 py-0.5 text-xs font-semibold ${
                  countdown.tone === "overdue"
                    ? "bg-[#FEF2F2] text-[#B91C1C]"
                    : countdown.tone === "due"
                    ? "bg-[#ECFDF5] text-[#065F46]"
                    : "bg-[#F3F4F6] text-[#374151]"
                }`}
              >
                {countdown.text}
              </span>
            )}
          </div>

          <h1 className="font-editorial mt-3 text-5xl font-semibold tracking-tight text-[#111827] sm:text-6xl">
            {activeMed.name}
          </h1>

          <p className="mt-2 text-xl capitalize text-[#4B5563]">{activeMed.purpose}</p>

          <div className="mx-auto my-6 flex h-32 w-32 items-center justify-center rounded-full bg-[#F3F1EB] ring-1 ring-[#E7E5DE]">
            <PillVisual look={activeMed.look} />
          </div>

          <p className="text-xl font-medium text-[#1F2937]">
            {activeMed.look || "Tablet"} · {activeMed.food} · {activeSlot}
          </p>
        </>
      ) : (
        <>
          <h1 className="font-editorial text-4xl font-semibold text-[#111827] sm:text-5xl">
            {t.allDoneTitle}
          </h1>
          <p className="mt-3 max-w-md text-lg text-[#4B5563]">{t.allDoneSub}</p>
        </>
      )}

      <div className="mt-9 flex flex-col items-center">
        <button
          type="button"
          onClick={handleVoiceTap}
          disabled={busy}
          aria-label={t.tapToSpeak}
          className={`flex h-16 w-16 items-center justify-center rounded-full border transition ${
            listening
              ? "animate-pulse border-[#0F766E] bg-[#0F766E] text-white"
              : "border-[#D1D5DB] bg-white text-[#111827] hover:border-[#0F766E]"
          }`}
        >
          <svg className="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
            <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
            <line x1="12" x2="12" y1="19" y2="22" />
          </svg>
        </button>

        <span className="mt-2.5 text-sm font-medium text-[#4B5563]">
          {listening ? t.listening : t.tapToSpeak}
        </span>

        <p className="mt-1.5 text-xs text-[#6B7280]">{t.capabilityHint}</p>

        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={() => handleUtterance(t.askNext)}
            className="rounded-full border border-[#E5E7EB] bg-white px-3.5 py-1.5 text-sm text-[#374151] hover:border-[#9CA3AF]"
          >
            “{t.askNext}”
          </button>
          <button
            type="button"
            onClick={() => handleUtterance(t.askStock)}
            className="rounded-full border border-[#E5E7EB] bg-white px-3.5 py-1.5 text-sm text-[#374151] hover:border-[#9CA3AF]"
          >
            “{t.askStock}”
          </button>
          {activeMed && activeSlot && (
            <button
              type="button"
              onClick={() => runProactiveCheckIn(true)}
              className="rounded-full border border-[#CCFBF1] bg-[#F0FDFA] px-3.5 py-1.5 text-sm font-medium text-[#0F766E] hover:border-[#0F766E]"
            >
              Voice Check-in
            </button>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleUtterance(manualText);
            setManualText("");
          }}
          className="mt-3 flex w-full max-w-md items-center gap-2"
        >
          <input
            type="text"
            value={manualText}
            onChange={(e) => setManualText(e.target.value)}
            placeholder={t.promptPlaceholder}
            className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-2 text-base text-[#111827] placeholder-[#9CA3AF] focus:border-[#0F766E] focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy || !manualText.trim()}
            className="rounded-lg border border-[#D1D5DB] bg-white px-4 py-2 text-sm font-semibold text-[#111827] hover:bg-[#F3F4F6] disabled:opacity-40"
          >
            Ask
          </button>
        </form>
      </div>

      {replyBanner && (
        <div className="mt-6 w-full max-w-lg rounded-xl border border-[#D1FAE5] bg-[#ECFDF5] px-5 py-3.5 text-lg font-medium text-[#065F46]">
          {replyBanner}
        </div>
      )}

      {activeMed && activeSlot && (
        <button
          type="button"
          onClick={handleConfirmDose}
          disabled={busy}
          className="mt-8 w-full max-w-lg rounded-2xl bg-[#1B5E20] px-8 py-5 text-2xl font-bold tracking-wide text-white transition hover:bg-[#144718] disabled:opacity-50"
        >
          ✓ {t.yesTookIt}
        </button>
      )}

      <div className="mt-6 w-full max-w-lg border-t border-[#E5E7EB] pt-5">
        {!showSymptomBox ? (
          <button
            type="button"
            onClick={() => setShowSymptomBox(true)}
            className="text-base font-medium text-[#B91C1C] hover:underline"
          >
            {t.unwell}
          </button>
        ) : (
          <div className="flex flex-col gap-2.5 text-left">
            <input
              type="text"
              value={symptomText}
              onChange={(e) => setSymptomText(e.target.value)}
              placeholder="Describe how you feel (e.g., feeling dizzy)..."
              className="w-full rounded-lg border border-[#FCA5A5] bg-white px-3.5 py-2.5 text-base text-[#111827] focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSymptomBox(false)}
                className="rounded-lg px-4 py-2 text-sm text-[#6B7280]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleReportSymptom}
                disabled={busy || !symptomText.trim()}
                className="rounded-lg bg-[#B91C1C] px-5 py-2 text-sm font-semibold text-white hover:bg-[#991B1B]"
              >
                Notify Caregiver Now
              </button>
            </div>
          </div>
        )}

        <p className="mt-4 text-xs text-[#9CA3AF]">{t.safetyNote}</p>
      </div>
    </main>
  );
}