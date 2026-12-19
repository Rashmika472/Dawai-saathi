/* Understanding what the elder said (loose, multilingual keyword matching)
   and deciding what to say back. No network or API key is needed. */
(function (root) {
  const I18N = root.I18N;
  const Store = root.Store;

  /* ---------- keyword tables ---------- */
  const PURPOSE_WORDS = {
    "sugar": ["sugar", "diabetes", "diabetic", "शुगर", "मधुमेह", "डायबिटीज", "షుగర్", "సుగర్", "మధుమేహం", "డయాబెటిస్"],
    "blood pressure": ["blood pressure", "bp", "pressure", "बीपी", "ब्लड प्रेशर", "प्रेशर", "బీపీ", "బి పి", "బ్లడ్ ప్రెషర్", "ప్రెషర్"],
    "cholesterol": ["cholesterol", "कोलेस्ट्रॉल", "కొలెస్ట్రాల్"],
    "heart": ["heart", "दिल", "हृदय", "గుండె", "హార్ట్"]
  };
  const YES = ["yes", "yeah", "yep", "haan", "han", "ha", "avunu", "avnu", "correct", "right", "ok", "okay", "हाँ", "हां", "जी", "अवును", "అవును", "సరే"];
  const NO = ["no", "nope", "nahi", "nahin", "kadu", "kaadu", "नहीं", "नही", "కాదు", "లేదు"];
  const SYMPTOM = ["dizzy", "dizziness", "giddy", "pain", "chest", "vomit", "nausea", "side effect", "sideeffect", "swelling", "breathless", "faint", "chakkar", "dard", "ulti", "चक्कर", "दर्द", "उल्टी", "सीने", "తల తిరుగ", "నొప్పి", "వాంతి", "ఛాతి", "ఛాతీ", "దుష్ప్రభావ"];
  const NEW_TABLET = ["new tablet", "new medicine", "new tablets", "doctor changed", "changed my medicine", "changed the medicine", "naya goli", "nayi goli", "nayi dawai", "नई गोली", "नयी गोली", "नई दवाई", "डॉक्टर ने बदल", "दवाई बदल", "गोली बदल", "दवा बदल","కొత్త మాత్ర", "కొత్త మందు", "డాక్టర్ మార్చ"];
  const DOSE_CHECK = ["did i take", "did i have", "have i taken", "have i had", "did i already", "kya maine", "maine li kya", "liya kya", "li kya", "खाई क्या", "ली क्या", "लिया क्या", "क्या मैंने", "ली या नहीं", "ली या नही", "खा ली क्या","వేసుకున్నానా", "తీసుకున్నానా", "తీసుకున్నాన"];
  const TAKEN = ["taken", "i took", "took it", "took my", "le liya", "le li", "li maine", "ले ली", "ले लिया", "खा ली", "खा लिया", "हो गया", "ho gaya", "kha li","వేసుకున్నాను", "వేసుకున్నా", "తీసుకున్నాను", "తీసుకున్నా"];
  const WHAT_NOW = ["which tablet should", "what should i take", "which medicine should", "what tablet", "which tablet now", "which tablet do i", "kaun si goli", "kaunsi goli", "kaun si dawai", "कौन सी गोली", "कौन सी दवाई", "ఏ మాత్ర వేసుకోవాలి", "ఏ మాత్ర వేసుకోవా", "ఈరోజు ఏ మాత్ర"];
  const NEXT = ["next tablet", "next dose", "what next", "agli goli", "अगली गोली", "अगली दवाई", "తదుపరి మాత్ర", "తరువాత మాత్ర", "తర్వాత మాత్ర"];
  const REPEAT = ["repeat", "say again", "once more", "again please", "phir se", "dobara", "दोबारा", "फिर से", "మళ్ళీ చెప్పు", "మళ్లీ చెప్పు", "మరలా చెప్పు"];
  const MORNING = ["morning", "subah", "सुबह", "ఉదయం"];
  const NIGHT = ["night", "evening", "raat", "shaam", "रात", "शाम", "రాత్రి", "సాయంత్రం"];

  const TOKEN_SPLIT = /[^a-z0-9ऀ-ॿఀ-౿]+/;

  function norm(text) { return String(text || "").toLowerCase().replace(/\s+/g, " ").trim(); }

  /* Short Latin words must match a whole token ("no" must not match "know"). */
  function has(text, words) {
    const tokens = text.split(TOKEN_SPLIT);
    return words.some(function (w) {
      if (/^[a-z]+$/.test(w) && w.length <= 4) return tokens.indexOf(w) !== -1;
      return text.indexOf(w) !== -1;
    });
  }

  function levenshtein(a, b) {
    const dp = [];
    for (let i = 0; i <= a.length; i++) { dp[i] = [i]; }
    for (let j = 1; j <= b.length; j++) { dp[0][j] = j; }
    for (let i = 1; i <= a.length; i++) {
      for (let j = 1; j <= b.length; j++) {
        dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
    }
    return dp[a.length][b.length];
  }

  function purposeOf(text) {
    for (const p in PURPOSE_WORDS) { if (has(text, PURPOSE_WORDS[p])) return p; }
    return null;
  }

  /* "metaformin" still finds "Metformin 500 mg". Telugu/Hindi spellings of the
     names are matched through the optional `alias` list on a medicine. */
  function medByName(text, meds) {
    const tokens = text.split(TOKEN_SPLIT).filter(function (t) { return t.length >= 5; });
    let best = null, bestScore = 99;
    meds.forEach(function (m) {
      const first = norm(m.name).split(" ")[0];
      tokens.forEach(function (tok) {
        const d = levenshtein(tok, first);
        if (d <= 2 && d < bestScore) { best = m; bestScore = d; }
      });
      (m.alias || []).forEach(function (a) { if (text.indexOf(norm(a)) !== -1) { best = m; bestScore = 0; } });
    });
    return best;
  }

  function periodOf(text) {
    if (has(text, MORNING)) return "morning";
    if (has(text, NIGHT)) return "night";
    return null;
  }

  /* ---------- parse ---------- */
  function parse(text) {
    const s = norm(text);
    const out = { text: s, purpose: purposeOf(s), period: periodOf(s), med: medByName(s, Store.state.meds), intent: "unknown" };
    if (!s) { out.intent = "empty"; return out; }
    if (has(s, SYMPTOM)) out.intent = "symptom";
    else if (has(s, NEW_TABLET)) out.intent = "new_tablet";
    else if (has(s, DOSE_CHECK)) out.intent = "dose_check";
    else if (has(s, TAKEN)) out.intent = "taken";
    else if (has(s, NEXT)) out.intent = "next";
    else if (has(s, REPEAT)) out.intent = "repeat";
    else if (out.purpose || out.med) out.intent = "which_tablet";
    else if (has(s, WHAT_NOW)) out.intent = "what_now";
    else if (has(s, YES) && !has(s, NO)) out.intent = "yes";
    else if (has(s, NO)) out.intent = "no";
    return out;
  }

  /* ---------- dialog ---------- */
  const Dialog = {
    lang: "en",
    awaiting: null,          // {type:"taken", key}
    lastReminded: null,      // dose key
    lastSay: "",
    misses: 0,               // consecutive "could not understand"
    silences: 0,             // consecutive "heard nothing"
    RETRY_MS: 10 * 60 * 1000,
    MAX_REMINDERS: 3,        // first reminder + 2 repeats

    say: function (key, vars) { return I18N.t(Dialog.lang, key, vars); },

    describe: function (med) {
      const L = Dialog.lang;
      return {
        name: med.name,
        look: med.look ? med.look + " " : "",
        purpose: I18N.purposeWord(med.purpose, L),
        food: I18N.foodWord(med.food, L)
      };
    },

    /* Medicine the user means: by purpose or by (fuzzy) name. */
    findMeds: function (p) {
      if (p.med) return [p.med];
      if (p.purpose) return Store.state.meds.filter(function (m) { return m.purpose === p.purpose; });
      return [];
    },

    result: function (say, extra) {
      Dialog.lastSay = say;
      return Object.assign({ say: say, lang: Dialog.lang, awaiting: !!Dialog.awaiting, understood: true }, extra || {});
    },

    miss: function () {
      Dialog.misses++;
      const say = Dialog.say(Dialog.misses >= 2 ? "unknown" : "miss");
      Dialog.lastSay = say;
      return { say: say, lang: Dialog.lang, awaiting: !!Dialog.awaiting, understood: false, fallback: Dialog.misses >= 2 };
    },

    /* The browser reported silence / noise only. */
    heardNothing: function () {
      Dialog.silences++;
      const say = Dialog.say("deaf");
      Dialog.lastSay = say;
      return { say: say, lang: Dialog.lang, awaiting: !!Dialog.awaiting, understood: false, callFamily: Dialog.silences >= 2 };
    },

    /* Recognition confidence too low: never act on a guess. */
    lowConfidence: function () { return Dialog.miss(); },

    offline: function () {
      const say = Dialog.say("offline");
      Dialog.lastSay = say;
      return { say: say, lang: Dialog.lang, awaiting: false, understood: false, fallback: true };
    },

    callFamily: function (now) {
      Store.pushAlert("The elder pressed 'Call my family' and needs help.", now);
      return Dialog.result(Dialog.say("call_sent"));
    },

    announce: function (meds) {
      return meds.map(function (m) {
        const d = Dialog.describe(m);
        const times = m.times.map(function (t) { return I18N.fmtTime(t, Dialog.lang); }).join(", ");
        return Dialog.say("announce", { name: d.name, purpose: d.purpose, time: times, food: d.food });
      }).join(" ");
    },

    reminderText: function (dose) {
      const d = Dialog.describe(dose.med);
      let say = Dialog.say("reminder", { time: I18N.fmtTime(dose.slot, Dialog.lang), look: d.look, purpose: d.purpose, name: d.name, food: d.food });
      if (dose.med.isNew) {
        say = Dialog.say("new_prefix") + say;
        dose.med.isNew = false;
        Store.save();
      }
      return say;
    },

    remind: function (dose) {
      Dialog.lastReminded = dose.key;
      const say = Dialog.reminderText(dose);
      Dialog.lastSay = say;
      return say;
    },

    /* Called every few seconds by the app. Returns reminders / family alerts due now. */
    tick: function (now) {
      const events = [];
      const nowMs = now.getTime();
      Store.pending(now, 0, 180).forEach(function (d) {
        const r = Store.reminder(d.key);
        if (r.alerted) return;
        const waited = nowMs - r.lastAt;
        if (r.count === 0 || (r.count < Dialog.MAX_REMINDERS && waited >= Dialog.RETRY_MS)) {
          r.count++; r.lastAt = nowMs;
          events.push({ type: "reminder", dose: d, say: Dialog.remind(d) });
        } else if (r.count >= Dialog.MAX_REMINDERS && waited >= Dialog.RETRY_MS) {
          r.alerted = true;
          Store.pushAlert("The elder has not confirmed the " + d.slot + " dose of " + d.med.name + ".", now);
          events.push({ type: "alert", dose: d });
        }
      });
      /* Several tablets due together are spoken as one message, so "taken" is
         resolved against the earliest pending dose (or the medicine named). */
      if (events.filter(function (e) { return e.type === "reminder"; }).length > 1) Dialog.lastReminded = null;
      Store.save();
      return events;
    },

    /* Pick the dose that "taken" refers to. */
    candidateDose: function (p, now) {
      const pend = Store.pending(now, 30, 360);
      const named = Dialog.findMeds(p);
      if (named.length) {
        const ids = named.map(function (m) { return m.id; });
        const hit = pend.find(function (d) { return ids.indexOf(d.medId) !== -1; });
        if (hit) return { dose: hit };
        const all = Store.dosesToday(now).filter(function (d) { return ids.indexOf(d.medId) !== -1 && Store.isTaken(d.key); });
        return { taken: all.length ? Store.record(all[all.length - 1].key) : null, named: named[0] };
      }
      if (Dialog.lastReminded) {
        const hit = Store.dosesToday(now).find(function (d) { return d.key === Dialog.lastReminded && !Store.isTaken(d.key); });
        if (hit) return { dose: hit };
      }
      if (pend.length) return { dose: pend[0] };
      return { taken: Store.recentTaken(now, 4) };
    },

    confirmLog: function (now) {
      const key = Dialog.awaiting.key;
      Dialog.awaiting = null;
      const dose = Store.dosesToday(now).find(function (d) { return d.key === key; });
      if (!dose) return Dialog.result(Dialog.say("nothing_due"));
      if (Store.isTaken(key)) return Dialog.guard(Store.record(key), dose.med, now);
      const res = Store.logDose(dose, now);
      let say = Dialog.say("logged");
      const med = dose.med;
      if (res.daysLeft <= 5 && !med.lowAlerted) {
        med.lowAlerted = true;
        say += " " + Dialog.say("low", { purpose: I18N.purposeWord(med.purpose, Dialog.lang) || med.name, days: res.daysLeft });
        Store.pushAlert("Refill needed: " + med.name + " will finish in " + res.daysLeft + " days.", now);
        Store.save();
      }
      const more = Store.pending(now, 30, 360).length;
      if (more > 0) say += " " + Dialog.say("remaining", { n: more });
      return Dialog.result(say);
    },

    guard: function (rec, med, now) {
      Store.pushAlert("The elder tried to take " + med.name + " again after taking it at " + rec.time + ".", now);
      return Dialog.result(Dialog.say("already", { name: med.name, time: I18N.fmtTime(rec.time, Dialog.lang) }));
    },

    /* ---------- the main entry point ---------- */
    handle: function (text, opts) {
      opts = opts || {};
      const now = opts.now || Store.clock();
      const detected = I18N.detectLang(text);
      if (detected) Dialog.lang = detected;
      const p = parse(text);

      /* A yes/no answer is only read as such while a question is open. */
      if (Dialog.awaiting) {
        if (p.intent === "yes") { Dialog.misses = 0; return Dialog.confirmLog(now); }
        if (p.intent === "no") {
          Dialog.awaiting = null; Dialog.misses = 0;
          return Dialog.result(Dialog.say("not_logged"));
        }
        if (p.intent !== "symptom" && p.intent !== "new_tablet") {
          Dialog.misses++;
          return Dialog.result(Dialog.say("yesno"), { fallback: false });
        }
      }

      if (p.intent === "empty" || p.intent === "unknown" || p.intent === "yes" || p.intent === "no") return Dialog.miss();
      Dialog.misses = 0; Dialog.silences = 0;

      switch (p.intent) {
        case "symptom":
          Store.pushAlert("The elder mentioned a symptom or side effect (\"" + p.text + "\"). Please call them.", now);
          return Dialog.result(Dialog.say("symptom"));

        case "new_tablet":
          Store.pushAlert("The elder says there is a new or changed tablet. Please update the medicine list.", now);
          return Dialog.result(Dialog.say("new_ask"));

        case "which_tablet": {
          const meds = Dialog.findMeds(p);
          if (!meds.length) {
            const word = I18N.purposeWord(p.purpose, Dialog.lang) || p.purpose;
            return Dialog.result(Dialog.say("which_none", { purpose: word }));
          }
          const say = meds.map(function (m) {
            const d = Dialog.describe(m);
            const times = m.times.map(function (t) { return I18N.fmtTime(t, Dialog.lang); }).join(", ");
            return Dialog.say("which_found", { look: d.look, name: d.name, purpose: d.purpose, food: d.food, time: times });
          }).join(" ");
          return Dialog.result(say);
        }

        case "what_now": {
          const pend = Store.pending(now, 30, 360);
          if (pend.length) {
            const say = pend.map(function (d) {
              const x = Dialog.describe(d.med);
              return Dialog.say("now_take", { look: x.look, purpose: x.purpose, name: x.name, food: x.food });
            }).join(" ");
            Dialog.lastReminded = pend[0].key;
            return Dialog.result(say);
          }
          return Dialog.nextDoseReply(now);
        }

        case "next":
          return Dialog.nextDoseReply(now);

        case "repeat":
          return Dialog.result(Dialog.lastSay || Dialog.say("repeat_none"));

        case "dose_check": {
          let doses = Store.dosesToday(now).filter(function (d) { return d.min <= Store.nowMin(now) + 30; });
          if (p.period === "morning") doses = doses.filter(function (d) { return d.min < 12 * 60; });
          if (p.period === "night") doses = doses.filter(function (d) { return d.min >= 17 * 60; });
          const named = Dialog.findMeds(p);
          if (named.length) {
            const ids = named.map(function (m) { return m.id; });
            doses = Store.dosesToday(now).filter(function (d) { return ids.indexOf(d.medId) !== -1; });
          }
          if (!doses.length) return Dialog.result(Dialog.say("dose_none"));
          const say = doses.map(function (d) {
            const rec = Store.record(d.key);
            return rec ? Dialog.say("dose_taken", { name: d.med.name, time: I18N.fmtTime(rec.time, Dialog.lang) })
                       : Dialog.say("dose_pending", { name: d.med.name });
          }).join(" ");
          return Dialog.result(say);
        }

        case "taken": {
          const c = Dialog.candidateDose(p, now);
          if (c.dose) {
            Dialog.awaiting = { type: "taken", key: c.dose.key };
            return Dialog.result(Dialog.say("confirm_q", { name: c.dose.med.name }));
          }
          if (c.taken) {
            const med = Store.medById(c.taken.medId);
            return Dialog.guard(c.taken, med, now);
          }
          return Dialog.result(Dialog.say("nothing_due"));
        }
      }
      return Dialog.miss();
    },

    nextDoseReply: function (now) {
      const n = Store.nextDose(now);
      if (!n) return Dialog.result(Dialog.say("next_none"));
      return Dialog.result(Dialog.say("next", { name: n.med.name, time: I18N.fmtTime(n.slot, Dialog.lang) }));
    },

    /* The big on-screen Yes / No buttons. */
    answerButton: function (yes, now) {
      if (!Dialog.awaiting) return Dialog.result(Dialog.say("nothing_due"));
      if (yes) return Dialog.confirmLog(now || Store.clock());
      Dialog.awaiting = null;
      return Dialog.result(Dialog.say("not_logged"));
    }
  };

  root.Intents = { parse: parse, has: has, levenshtein: levenshtein, medByName: medByName };
  root.Dialog = Dialog;
})(typeof window !== "undefined" ? window : globalThis);
