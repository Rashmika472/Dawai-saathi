/* Language strings, time formatting and per-sentence language detection.
   Medicine names are always kept in English (as printed on the strip). */
(function (root) {
  const STR = {
    en: {
      greet: "Namaste. How can I help you?",
      which_found: "The {look}tablet, {name}, is for {purpose}. Take it {food} at {time}. Shall I repeat?",
      which_none: "I do not have a {purpose} tablet in your list. Please ask your family to add it.",
      dose_taken: "You took {name} at {time}.",
      dose_pending: "{name} is not taken yet.",
      dose_none: "You have no tablets scheduled for that time.",
      reminder: "It is {time}. Please take your {look}{purpose} tablet, {name}, {food}. Say taken when done.",
      new_prefix: "This is your new tablet. ",
      confirm_q: "You took {name}. Is that right?",
      logged: "Thank you. I have noted it.",
      not_logged: "Okay, I have not noted it.",
      already: "You already took {name} at {time}. Please do not take it again.",
      nothing_due: "You have no tablet due right now.",
      symptom: "I cannot advise on this. Please call your doctor. If it is an emergency, call 108.",
      new_ask: "Please ask your family to add it. I have sent them a message.",
      announce: "A new tablet has been added: {name}, for {purpose}, at {time} {food}.",
      low: "Your {purpose} tablets will finish in {days} days. I have told your family.",
      miss: "Sorry, please say it again.",
      deaf: "I cannot hear you. Please speak closer.",
      offline: "No internet. Reminders will still play, but I cannot hear you right now.",
      yesno: "Please say yes or no.",
      next: "Your next tablet is {name} at {time}.",
      next_none: "No more tablets today.",
      repeat_none: "I have nothing to repeat yet.",
      unknown: "Sorry, I did not understand. You can ask: which tablet is for sugar?",
      call_sent: "I have sent a message to your family.",
      now_take: "Please take your {look}{purpose} tablet, {name}, {food}.",
      remaining: "{n} more tablet to confirm."
    },
    hi: {
      greet: "नमस्ते। मैं आपकी कैसे मदद करूँ?",
      which_found: "{look}गोली {name} {purpose} के लिए है। इसे {time} {food} लें। क्या दोबारा बोलूँ?",
      which_none: "आपकी सूची में {purpose} की गोली नहीं है। कृपया परिवार से जुड़वाएँ।",
      dose_taken: "आपने {name} {time} पर ली।",
      dose_pending: "{name} अभी नहीं ली है।",
      dose_none: "उस समय के लिए कोई गोली नहीं है।",
      reminder: "{time} हो गया है। कृपया अपनी {look}{purpose} की गोली {name} {food} लें। लेने के बाद 'ले ली' बोलें।",
      new_prefix: "यह आपकी नई गोली है। ",
      confirm_q: "आपने {name} ली। क्या यह सही है?",
      logged: "धन्यवाद। मैंने लिख लिया।",
      not_logged: "ठीक है, मैंने नहीं लिखा।",
      already: "आपने {name} {time} पर पहले ही ले ली है। कृपया दोबारा न लें।",
      nothing_due: "अभी कोई गोली लेने का समय नहीं है।",
      symptom: "इस बारे में मैं सलाह नहीं दे सकता। कृपया अपने डॉक्टर को फ़ोन करें। आपात स्थिति में 108 पर कॉल करें।",
      new_ask: "कृपया अपने परिवार से इसे जुड़वाएँ। मैंने उन्हें संदेश भेज दिया है।",
      announce: "नई गोली जोड़ी गई है: {name}, {purpose} के लिए, {time} {food}।",
      low: "आपकी {purpose} की गोलियाँ {days} दिन में खत्म हो जाएँगी। मैंने परिवार को बता दिया है।",
      miss: "माफ़ कीजिए, कृपया फिर से बोलिए।",
      deaf: "मुझे आपकी आवाज़ नहीं आ रही। कृपया पास आकर बोलिए।",
      offline: "इंटरनेट नहीं है। रिमाइंडर बजेंगे, पर अभी मैं सुन नहीं सकता।",
      yesno: "कृपया हाँ या नहीं बोलिए।",
      next: "आपकी अगली गोली {name} है, {time} पर।",
      next_none: "आज और गोलियाँ नहीं हैं।",
      repeat_none: "दोहराने के लिए अभी कुछ नहीं है।",
      unknown: "माफ़ कीजिए, समझ नहीं आया। आप पूछ सकते हैं, 'शुगर की गोली कौन सी है?'",
      call_sent: "मैंने आपके परिवार को संदेश भेज दिया है।",
      now_take: "अभी {look}{purpose} की गोली {name} {food} लें।",
      remaining: "अभी {n} गोली और बतानी है।"
    },
    te: {
      greet: "నమస్కారం. నేను ఎలా సహాయం చేయగలను?",
      which_found: "{look}{name} మాత్ర {purpose} కోసం. దీన్ని {time} కు {food} వేసుకోండి. మళ్ళీ చెప్పమంటారా?",
      which_none: "మీ జాబితాలో {purpose} మాత్ర లేదు. దయచేసి మీ కుటుంబాన్ని జోడించమని చెప్పండి.",
      dose_taken: "మీరు {name} ను {time} కు వేసుకున్నారు.",
      dose_pending: "{name} ఇంకా వేసుకోలేదు.",
      dose_none: "ఆ సమయానికి మాత్రలు ఏమీ లేవు.",
      reminder: "{time} అయింది. దయచేసి మీ {look}{purpose} మాత్ర {name} ను {food} వేసుకోండి. వేసుకున్నాక 'వేసుకున్నాను' అనండి.",
      new_prefix: "ఇది మీ కొత్త మాత్ర. ",
      confirm_q: "మీరు {name} వేసుకున్నారు. సరిగ్గా ఉందా?",
      logged: "ధన్యవాదాలు. నమోదు చేశాను.",
      not_logged: "సరే, నమోదు చేయలేదు.",
      already: "మీరు {name} ను {time} కు ఇప్పటికే వేసుకున్నారు. దయచేసి మళ్ళీ వేసుకోకండి.",
      nothing_due: "ఇప్పుడు వేసుకోవాల్సిన మాత్ర ఏదీ లేదు.",
      symptom: "దీనిపై నేను సలహా ఇవ్వలేను. దయచేసి మీ డాక్టర్‌కు ఫోన్ చేయండి. అత్యవసరమైతే 108 కి కాల్ చేయండి.",
      new_ask: "దయచేసి దీన్ని జోడించమని మీ కుటుంబాన్ని అడగండి. వారికి సందేశం పంపాను.",
      announce: "కొత్త మాత్ర జోడించబడింది: {name}, {purpose} కోసం, {time} కు {food}.",
      low: "మీ {purpose} మాత్రలు {days} రోజుల్లో అయిపోతాయి. మీ కుటుంబానికి చెప్పాను.",
      miss: "క్షమించండి, దయచేసి మళ్ళీ చెప్పండి.",
      deaf: "మీ మాట వినిపించడం లేదు. దయచేసి దగ్గరగా మాట్లాడండి.",
      offline: "ఇంటర్నెట్ లేదు. రిమైండర్లు వస్తాయి, కానీ ఇప్పుడు నేను వినలేను.",
      yesno: "దయచేసి అవును లేదా కాదు అనండి.",
      next: "మీ తదుపరి మాత్ర {name}, {time} కు.",
      next_none: "ఈ రోజు ఇక మాత్రలు లేవు.",
      repeat_none: "చెప్పడానికి ఇంకా ఏమీ లేదు.",
      unknown: "క్షమించండి, అర్థం కాలేదు. ఉదాహరణకు, 'షుగర్ మాత్ర ఏది?' అని అడగండి.",
      call_sent: "మీ కుటుంబానికి సందేశం పంపాను.",
      now_take: "ఇప్పుడు {look}{purpose} మాత్ర {name} ను {food} వేసుకోండి.",
      remaining: "ఇంకా {n} మాత్ర నిర్ధారించాలి."
    }
  };

  const FOOD = {
    en: { "after food": "after food", "before food": "before food", "any time": "any time" },
    hi: { "after food": "खाने के बाद", "before food": "खाने से पहले", "any time": "किसी भी समय" },
    te: { "after food": "భోజనం తర్వాత", "before food": "భోజనానికి ముందు", "any time": "ఎప్పుడైనా" }
  };

  const PURPOSE = {
    en: { "sugar": "sugar", "blood pressure": "blood pressure", "cholesterol": "cholesterol", "heart": "heart", "other": "" },
    hi: { "sugar": "शुगर", "blood pressure": "बीपी", "cholesterol": "कोलेस्ट्रॉल", "heart": "दिल", "other": "" },
    te: { "sugar": "షుగర్", "blood pressure": "బీపీ", "cholesterol": "కొలెస్ట్రాల్", "heart": "గుండె", "other": "" }
  };

  const PERIOD = {
    en: ["AM", "PM"],
    hi: ["सुबह", "दोपहर", "शाम", "रात"],
    te: ["ఉదయం", "మధ్యాహ్నం", "సాయంత్రం", "రాత్రి"]
  };

  function fill(template, vars) {
    return String(template).replace(/\{(\w+)\}/g, function (_, k) {
      return vars && vars[k] !== undefined && vars[k] !== null ? vars[k] : "";
    }).replace(/\s+/g, " ").replace(/\s+([.,।?])/g, "$1").trim();
  }

  function t(lang, key, vars) {
    const table = STR[lang] || STR.en;
    return fill(table[key] || STR.en[key] || key, vars);
  }

  /* "08:10" -> "8:10 AM" (English) or "8:10 सुबह" (Hindi) or "8:10 ఉదయం" (Telugu) */
  function fmtTime(hhmm, lang) {
    const parts = String(hhmm).split(":");
    const h = parseInt(parts[0], 10);
    const m = parts[1] || "00";
    if (!lang || lang === "en") {
      const h12 = h % 12 === 0 ? 12 : h % 12;
      return h12 + ":" + m + " " + (h < 12 ? "AM" : "PM");
    }
    const h12 = h % 12 === 0 ? 12 : h % 12;
    let idx;
    if (h < 12) idx = 0; else if (h < 16) idx = 1; else if (h < 19) idx = 2; else idx = 3;
    return h12 + ":" + m + " " + PERIOD[lang][idx];
  }

  function foodWord(food, lang) {
    return (FOOD[lang] || FOOD.en)[food] || food || "";
  }

  function purposeWord(purpose, lang) {
    const table = PURPOSE[lang] || PURPOSE.en;
    return table[purpose] !== undefined ? table[purpose] : purpose;
  }

  /* Detect the language of ONE sentence. Script wins (Telugu / Devanagari);
     Latin text with common romanised Hindi words counts as Hindi; otherwise
     return null so the caller keeps the user's current language. */
  function detectLang(text) {
    const s = String(text || "");
    const te = (s.match(/[ఀ-౿]/g) || []).length;
    const dv = (s.match(/[ऀ-ॿ]/g) || []).length;
    if (te > 0 && te >= dv) return "te";
    if (dv > 0) return "hi";
    const romanHindi = /\b(goli|dawai|dawa|le liya|le li|haan|nahi|nahin|kaun|kya|subah|shaam|raat|aaj|maine|khayi|khai)\b/i;
    if (romanHindi.test(s)) return "hi";
    return null;
  }

  root.I18N = { STR: STR, t: t, fill: fill, fmtTime: fmtTime, foodWord: foodWord, purposeWord: purposeWord, detectLang: detectLang };
})(typeof window !== "undefined" ? window : globalThis);
