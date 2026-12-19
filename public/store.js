/* Local data store: medicine list, dose log, family alerts, reminder state.
   Everything is saved in the browser (localStorage). No server, no keys. */
(function (root) {
  const KEY = "dawaiSaathi.v1";

  function demoData() {
    return {
      seq: 4,
      meds: [
        { id: 1, name: "Metformin 500 mg", purpose: "sugar", look: "white round", times: ["08:00", "20:00"], food: "after food", count: 20, isNew: false, lowAlerted: false },
        { id: 2, name: "Amlodipine 5 mg", purpose: "blood pressure", look: "small pink", times: ["08:00"], food: "after food", count: 12, isNew: false, lowAlerted: false },
        { id: 3, name: "Atorvastatin 10 mg", purpose: "cholesterol", look: "white oval", times: ["21:00"], food: "after food", count: 6, isNew: false, lowAlerted: false }
      ],
      log: [],
      alerts: [],
      reminders: {},
      pendingAnnounce: []
    };
  }

  function load() {
    try {
      const raw = root.localStorage && root.localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.meds)) return parsed;
      }
    } catch (e) { /* storage blocked: fall back to memory */ }
    return demoData();
  }

  const Store = {
    state: load(),
    clock: function () { return new Date(); },

    save: function () {
      try { root.localStorage && root.localStorage.setItem(KEY, JSON.stringify(Store.state)); } catch (e) { /* ignore */ }
    },

    resetDemo: function () {
      Store.state = demoData();
      Store.save();
    },

    /* ---------- time helpers ---------- */
    dateKey: function (d) {
      const p = function (n) { return String(n).padStart(2, "0"); };
      return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
    },
    toMin: function (hhmm) {
      const parts = String(hhmm).split(":");
      return parseInt(parts[0], 10) * 60 + parseInt(parts[1] || "0", 10);
    },
    nowMin: function (d) { return d.getHours() * 60 + d.getMinutes(); },

    /* "8:00, 20:30, 9" -> ["08:00","20:30","09:00"], or null if any part is invalid */
    parseTimes: function (text) {
      const out = [];
      const parts = String(text || "").split(/[,;\s]+/).filter(Boolean);
      for (const part of parts) {
        const m = /^(\d{1,2})(?::(\d{2}))?$/.exec(part);
        if (!m) return null;
        const h = parseInt(m[1], 10);
        const min = m[2] ? parseInt(m[2], 10) : 0;
        if (h > 23 || min > 59) return null;
        out.push(String(h).padStart(2, "0") + ":" + String(min).padStart(2, "0"));
      }
      return out.length ? out.sort() : null;
    },

    /* ---------- medicines ---------- */
    addMed: function (m) {
      const med = {
        id: Store.state.seq++,
        name: m.name.trim(),
        purpose: m.purpose || "other",
        look: (m.look || "").trim(),
        times: m.times,
        food: m.food || "after food",
        count: Number.isFinite(m.count) ? m.count : 30,
        isNew: true,
        lowAlerted: false
      };
      Store.state.meds.push(med);
      Store.state.pendingAnnounce.push(med.id);
      Store.save();
      return med;
    },
    removeMed: function (id) {
      Store.state.meds = Store.state.meds.filter(function (m) { return m.id !== id; });
      Store.state.pendingAnnounce = Store.state.pendingAnnounce.filter(function (x) { return x !== id; });
      Store.save();
    },
    medById: function (id) {
      return Store.state.meds.find(function (m) { return m.id === id; }) || null;
    },
    takeAnnouncements: function () {
      const ids = Store.state.pendingAnnounce.slice();
      Store.state.pendingAnnounce = [];
      Store.save();
      return ids.map(Store.medById).filter(Boolean);
    },
    daysLeft: function (med) {
      const perDay = med.times.length || 1;
      return Math.floor(med.count / perDay);
    },

    /* ---------- doses ---------- */
    dosesToday: function (now) {
      const date = Store.dateKey(now);
      const out = [];
      Store.state.meds.forEach(function (med) {
        med.times.forEach(function (slot) {
          out.push({ key: date + "|" + med.id + "|" + slot, med: med, medId: med.id, slot: slot, min: Store.toMin(slot) });
        });
      });
      return out.sort(function (a, b) { return a.min - b.min; });
    },
    record: function (key) {
      return Store.state.log.find(function (l) { return l.key === key; }) || null;
    },
    isTaken: function (key) { return !!Store.record(key); },

    /* Untaken doses whose time is within [now - back, now + ahead] minutes. */
    pending: function (now, ahead, back) {
      const nm = Store.nowMin(now);
      return Store.dosesToday(now).filter(function (d) {
        return !Store.isTaken(d.key) && d.min <= nm + ahead && d.min >= nm - back;
      });
    },
    nextDose: function (now) {
      const nm = Store.nowMin(now);
      return Store.dosesToday(now).find(function (d) { return !Store.isTaken(d.key) && d.min > nm; }) || null;
    },
    /* Most recent taken dose today within the last `hours` hours. */
    recentTaken: function (now, hours) {
      const date = Store.dateKey(now);
      const cutoff = now.getTime() - hours * 3600 * 1000;
      const rows = Store.state.log.filter(function (l) { return l.date === date && l.at >= cutoff; });
      rows.sort(function (a, b) { return b.at - a.at; });
      return rows[0] || null;
    },

    logDose: function (dose, now) {
      if (Store.isTaken(dose.key)) return { duplicate: true };
      Store.state.log.push({
        key: dose.key, medId: dose.medId, slot: dose.slot, date: Store.dateKey(now),
        at: now.getTime(), time: String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0")
      });
      const med = dose.med;
      med.count = Math.max(0, med.count - 1);
      Store.save();
      return { duplicate: false, daysLeft: Store.daysLeft(med) };
    },

    /* ---------- reminders and alerts ---------- */
    reminder: function (key) {
      if (!Store.state.reminders[key]) Store.state.reminders[key] = { count: 0, lastAt: 0, alerted: false };
      return Store.state.reminders[key];
    },
    pushAlert: function (text, now) {
      const at = (now || Store.clock()).getTime();
      Store.state.alerts.unshift({ text: text, at: at });
      Store.state.alerts = Store.state.alerts.slice(0, 50);
      Store.save();
    }
  };

  root.Store = Store;
})(typeof window !== "undefined" ? window : globalThis);
