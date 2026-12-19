/* Screen logic: tabs, microphone, speech output, reminders, family screen. */
(function () {
  const $ = function (id) { return document.getElementById(id); };
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const synth = window.speechSynthesis;
  const SILENCE_WAIT_MS = 3000;    // wait this long after the last word so slow speakers are not cut off
  const NOTHING_HEARD_MS = 6000;   // no speech at all (TV, fan, traffic)
  const MIN_CONFIDENCE = 0.6;

  let rec = null;
  let listening = false;

  /* ---------- helpers ---------- */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function show(el, on) { el.classList.toggle("hidden", !on); }
  function clockTime(ms) {
    const d = new Date(ms);
    return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  }

  /* ---------- speech output ---------- */
  const working = {};   // language -> name of the voice that last spoke successfully

  /* Voices for a language, best first: the one that worked before, then voices known
     to be reliable (Hindi: Swara, Madhur), then the rest in the browser's own order.
     Some online voices are listed but fail to play, so speak() can try the next one. */
  function voiceCandidates(bcp) {
    if (!synth) return [];
    const prefix = bcp.slice(0, 2);
    const all = synth.getVoices().filter(function (v) { return v.lang === bcp || v.lang.indexOf(prefix) === 0; });
    const PREFER = { hi: ["Swara", "\u0938\u094D\u0935\u0930\u093E", "Madhur", "\u092E\u0927\u0941\u0930"] };
    const pref = PREFER[prefix] || [];
    function rank(v) {
      if (working[bcp] && v.name === working[bcp]) return 0;
      for (let i = 0; i < pref.length; i++) { if (v.name.indexOf(pref[i]) !== -1) return 1; }
      return 2;
    }
    return all.slice().sort(function (a, b) { return rank(a) - rank(b); });
  }

  function speak(text, lang, onEnd) {
    const bcp = { en: "en-IN", hi: "hi-IN", te: "te-IN" }[lang] || "en-IN";
    /* onEnd runs exactly once, even if the browser never reports that speech ended
       (some browsers hang when a voice cannot play). Without this, the mic would
       never open after the greeting. */
    let finished = false;
    let timer = null;
    let startTimer = null;
    let attemptId = 0;
    function finish() {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      clearTimeout(startTimer);
      if (onEnd) onEnd();
    }
    if (!synth) { finish(); return; }
    synth.cancel();
    const cands = voiceCandidates(bcp).slice(0, 3);   // try at most three voices
    const note = $("support-note");
    if (!cands.length && synth.getVoices().length) {
      // No voice for this language on this device: show the words and carry on without waiting.
      note.textContent = "This device has no " + bcp + " voice installed. The words are shown on screen instead.";
      show(note, true);
      finish();
      return;
    }
    show(note, false);
    timer = setTimeout(finish, Math.min(30000, 3000 + text.length * 130 + 12000));   // safety net

    function giveUp() {
      note.textContent = "The " + bcp + " voice could not play on this device. The words are shown on screen instead.";
      show(note, true);
      finish();
    }
    function attempt(i) {
      if (finished) return;
      const id = ++attemptId;
      const v = cands[i];
      const u = new SpeechSynthesisUtterance(text);
      u.lang = bcp;
      u.rate = 0.85;                 // slow, clear speech for older listeners
      if (v) u.voice = v;
      let started = false;
      function next() {
        if (id !== attemptId || finished) return;
        attemptId++;                 // ignore anything this utterance reports from now on
        clearTimeout(startTimer);
        if (i + 1 < cands.length) { try { synth.cancel(); } catch (e) { /* ignore */ } attempt(i + 1); }
        else giveUp();
      }
      u.onstart = function () {
        if (id !== attemptId) return;
        started = true;
        clearTimeout(startTimer);
        if (v) working[bcp] = v.name;
      };
      u.onend = function () { if (id === attemptId) finish(); };
      u.onerror = function (e) {
        if (id !== attemptId || finished) return;
        const err = e && e.error;
        if (err === "canceled" || err === "interrupted") {
          // Replaced by newer speech, which runs its own callback.
          finished = true; clearTimeout(timer); clearTimeout(startTimer);
          return;
        }
        next();
      };
      clearTimeout(startTimer);
      startTimer = setTimeout(function () { if (!started) next(); }, 4000);   // a voice that never starts
      synth.speak(u);
    }
    attempt(0);
  }

  /* ---------- elder screen ---------- */
  function setLang(lang) {
    Dialog.lang = lang;
    $("lang").value = { en: "en-IN", hi: "hi-IN", te: "te-IN" }[lang];
  }

  function renderNextDose() {
    const now = Store.clock();
    const due = Store.pending(now, 30, 360);
    const box = $("next-dose");
    if (due.length) {
      box.textContent = "Due now: " + due.map(function (d) { return d.med.name + " (" + (d.med.look || d.med.purpose) + ")"; }).join(", ");
    } else {
      const n = Store.nextDose(now);
      box.textContent = n ? "Next tablet: " + n.med.name + " at " + I18N.fmtTime(n.slot, "en") : "No more tablets today";
    }
  }

  function fallbackButtons(kind) {
    const wrap = $("fallback-buttons");
    wrap.innerHTML = "";
    const defs = kind === "family"
      ? [{ label: "Call my family", cls: "big bad", fn: function () { respond(Dialog.callFamily(Store.clock())); } }]
      : [
          { label: "Sugar tablet", cls: "big good", fn: function () { respond(Dialog.handle("which tablet is for sugar")); } },
          { label: "BP tablet", cls: "big good", fn: function () { respond(Dialog.handle("which tablet is for blood pressure")); } },
          { label: "I took my tablet", cls: "big good", fn: function () { respond(Dialog.handle("taken")); } }
        ];
    defs.forEach(function (d) {
      const b = document.createElement("button");
      b.className = d.cls; b.textContent = d.label; b.addEventListener("click", d.fn);
      wrap.appendChild(b);
    });
    show(wrap, true);
  }

  /* Show + speak one dialog result. */
  function respond(res, opts) {
    opts = opts || {};
    setLang(res.lang);
    $("spoken").textContent = res.say;
    show($("confirm-buttons"), !!res.awaiting);
    if (res.callFamily) fallbackButtons("family");
    else if (res.fallback) fallbackButtons("choices");
    else show($("fallback-buttons"), false);
    renderNextDose();
    renderFamily();
    speak(res.say, res.lang, function () {
      if (res.awaiting && !opts.noListen) listen();   // the app asked a question, so listen for the answer
    });
  }

  /* ---------- listening ---------- */
  function setListening(on) {
    listening = on;
    $("mic").classList.toggle("listening", on);
    $("mic-label").textContent = on ? "Listening\u2026 speak now" : "Tap and speak";
  }

  function listen() {
    if (listening) return;
    if (!navigator.onLine) { respond(Dialog.offline(), { noListen: true }); return; }
    if (!SR) {
      const note = $("support-note");
      note.textContent = "This browser has no speech recognition. Use Chrome or Edge, or type a sentence below.";
      show(note, true);
      return;
    }
    rec = new SR();
    rec.lang = $("lang").value;
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    let finalText = "", interim = "", conf = 1, nConf = 0, gotAny = false, settled = false;
    let quietTimer = null;
    const silenceTimer = setTimeout(function () {
      if (!gotAny) { settled = true; stop(); respond(Dialog.heardNothing(), { noListen: true }); }
    }, NOTHING_HEARD_MS);

    function stop() { clearTimeout(quietTimer); clearTimeout(silenceTimer); try { rec.stop(); } catch (e) { /* already stopped */ } }
    function done() {
      if (settled) return;
      settled = true; stop();
      const text = (finalText + " " + interim).trim();
      const avg = nConf ? conf / nConf : 1;
      if (!text) respond(Dialog.heardNothing(), { noListen: true });
      else if (avg < MIN_CONFIDENCE) respond(Dialog.lowConfidence(), { noListen: true });
      else respond(Dialog.handle(text));
    }

    rec.onstart = function () { setListening(true); };
    rec.onend = function () { setListening(false); if (!settled && gotAny) done(); };
    rec.onerror = function (e) {
      if (settled) return;
      if (e.error === "no-speech") { settled = true; stop(); respond(Dialog.heardNothing(), { noListen: true }); }
      else if (e.error === "network") { settled = true; stop(); respond(Dialog.offline(), { noListen: true }); }
      else if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        settled = true; stop();
        $("support-note").textContent = "Microphone is blocked. Allow the microphone for this page, or type below.";
        show($("support-note"), true);
      } else if (e.error !== "aborted") {
        // language-not-supported, audio-capture, bad-grammar and so on: never fail silently.
        settled = true; stop(); setListening(false);
        $("support-note").textContent = "The microphone could not start for this language (" + e.error + "). Try English, or use the buttons or the typed box.";
        show($("support-note"), true);
        fallbackButtons("choices");
      }
    };
    rec.onresult = function (e) {
      gotAny = true;
      clearTimeout(silenceTimer);
      interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) { finalText += " " + r[0].transcript; conf += r[0].confidence || 1; nConf++; }
        else interim += " " + r[0].transcript;
      }
      $("spoken").textContent = (finalText + " " + interim).trim() + " \u2026";
      clearTimeout(quietTimer);
      quietTimer = setTimeout(done, SILENCE_WAIT_MS);   // 3 seconds of quiet before processing
    };
    conf = 0;
    try { rec.start(); } catch (err) { setListening(false); }
  }

  function onMicTap() {
    synth && synth.cancel();
    const fresh = Store.takeAnnouncements();     // new tablets added by the family
    if (fresh.length) {
      const say = Dialog.announce(fresh);
      $("spoken").textContent = say;
      speak(say, Dialog.lang, listen);
    } else {
      $("spoken").textContent = I18N.t(Dialog.lang, "greet");
      speak(I18N.t(Dialog.lang, "greet"), Dialog.lang, listen);
    }
  }

  /* ---------- reminders ---------- */
  function runTick() {
    const events = Dialog.tick(Store.clock());
    const spoken = events.filter(function (ev) { return ev.type === "reminder"; }).map(function (ev) { return ev.say; });
    if (spoken.length) respond(Dialog.result(spoken.join(" ")), { noListen: true });   // one message, so nothing is cut off
    if (events.length) { renderNextDose(); renderFamily(); }
  }

  /* Demo button: pretend the first untaken dose is due right now. */
  function demoReminder() {
    const now = Store.clock();
    const dose = Store.dosesToday(now).find(function (d) { return !Store.isTaken(d.key); });
    if (!dose) { respond(Dialog.result(I18N.t(Dialog.lang, "next_none")), { noListen: true }); return; }
    respond(Dialog.result(Dialog.remind(dose)), { noListen: true });
  }

  /* ---------- family screen ---------- */
  function renderFamily() {
    const now = Store.clock();
    const list = $("med-list");
    list.innerHTML = Store.state.meds.map(function (m) {
      const days = Store.daysLeft(m);
      return '<div class="med"><div><b>' + esc(m.name) + "</b> \u00B7 " + esc(m.purpose) + " \u00B7 " + esc(m.look || "\u2014") +
        "<br>" + esc(m.times.join(", ")) + " \u00B7 " + esc(m.food) + "</div><div>" +
        '<span class="' + (days <= 5 ? "low" : "") + '">' + m.count + " left (" + days + " days)</span> " +
        '<button class="small bad" data-del="' + m.id + '">Remove</button></div></div>';
    }).join("") || '<div class="card">No medicines yet.</div>';

    $("alerts").innerHTML = Store.state.alerts.length
      ? Store.state.alerts.map(function (a) { return '<div class="alert"><b>' + clockTime(a.at) + "</b> " + esc(a.text) + "</div>"; }).join("")
      : "No alerts.";

    const date = Store.dateKey(now);
    const rows = Store.state.log.filter(function (l) { return l.date === date; });
    $("log").innerHTML = rows.length
      ? rows.map(function (l) {
          const med = Store.medById(l.medId);
          return '<div class="logline">' + l.time + " \u2014 " + esc(med ? med.name : "removed medicine") + " (scheduled " + l.slot + ")</div>";
        }).join("")
      : "No doses logged yet today.";
  }

  function switchTab(which) {
    show($("elder"), which === "elder");
    show($("family"), which === "family");
    $("tab-elder").classList.toggle("active", which === "elder");
    $("tab-family").classList.toggle("active", which === "family");
    if (which === "family") renderFamily(); else renderNextDose();
  }

  /* ---------- wiring ---------- */
  $("tab-elder").addEventListener("click", function () { switchTab("elder"); });
  $("tab-family").addEventListener("click", function () { switchTab("family"); });
  $("mic").addEventListener("click", onMicTap);
  $("btn-yes").addEventListener("click", function () { respond(Dialog.answerButton(true), { noListen: true }); });
  $("btn-no").addEventListener("click", function () { respond(Dialog.answerButton(false), { noListen: true }); });
  $("btn-test-reminder").addEventListener("click", demoReminder);
  $("lang").addEventListener("change", function (e) { Dialog.lang = e.target.value.slice(0, 2); });

  $("type-form").addEventListener("submit", function (e) {
    e.preventDefault();
    const v = $("type-input").value;
    $("type-input").value = "";
    respond(Dialog.handle(v), { noListen: true });
  });

  $("med-form").addEventListener("submit", function (e) {
    e.preventDefault();
    const times = Store.parseTimes($("m-times").value);
    if (!times) { alert("Please type times like 08:00, 20:00"); return; }
    Store.addMed({
      name: $("m-name").value, purpose: $("m-purpose").value, look: $("m-look").value,
      times: times, food: $("m-food").value, count: parseInt($("m-count").value, 10)
    });
    e.target.reset();
    renderFamily();
  });

  $("med-list").addEventListener("click", function (e) {
    const id = e.target.getAttribute && e.target.getAttribute("data-del");
    if (id) { Store.removeMed(parseInt(id, 10)); renderFamily(); }
  });
  $("btn-reset").addEventListener("click", function () {
    if (confirm("Reset all demo data?")) { Store.resetDemo(); renderFamily(); renderNextDose(); }
  });

  if (synth) synth.onvoiceschanged = function () { /* voices list is now complete */ };
  window.addEventListener("offline", function () {
    $("spoken").textContent = I18N.t(Dialog.lang, "offline");
  });

  renderNextDose();
  renderFamily();
  setInterval(runTick, 15000);
  runTick();
})();
