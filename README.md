# Dawai Saathi (दवाई साथी · మందుల తోడు)

A voice-first medicine companion for elderly people in India who live alone.
They ask out loud, "Which tablet is for sugar?" or "Did I take my morning dose?", and hear a clear
spoken answer. They get a spoken reminder at each dose time, so they no longer have to ask
a son or daughter every time. A family member is alerted only when it matters.

This is the Round 2 prototype. It is a web app, runs with one command, and needs **no API keys**.

## Run it

```bash
docker compose up
```

Open http://localhost:3000. (No `.env` file is needed. See `.env.example` for placeholders used by a future cloud version.)

Use **Chrome or Edge** for the microphone. Speech recognition in these browsers uses the internet.
Without a microphone you can type sentences in the "No microphone?" box on the Elder screen.

## Environment variables and API keys

**The prototype needs no API keys and no environment variables.** It starts with `docker compose up` and shows its main screen without a `.env` file. Speech recognition and speech output use the browser's built-in features, and data is stored in the browser.

`.env.example` lists the variables a future cloud version would use. They are placeholders and are **not read by this prototype**:

| Variable | Purpose (future version) | Needed now? |
|---|---|---|
| `STT_API_KEY` | Hosted speech-to-text for better regional accents | No |
| `TTS_API_KEY` | Hosted text-to-speech voices | No |
| `SMS_API_KEY` | SMS / WhatsApp alerts to family | No |

If a feature needs a key later, the app will show a "key not set" message instead of failing. Never commit real keys.

## Try this demo (about 2 minutes)

1. **Elder** tab, tap the big microphone and say: *"Which tablet is for sugar?"*
2. Tap **Play reminder now**, then say *"taken"*. The app reads it back, say *"yes"*. The dose is logged.
3. Say *"Did I take my morning dose?"* and it answers from the log.
4. Say *"taken"* again for the same tablet. The double-dose guard says not to take it again and alerts the family.
5. Switch to **Family**, add a new medicine. Back on **Elder**, tap the mic: the app announces the new tablet.
6. Say *"I feel dizzy"*. It refuses to give medical advice, points to the doctor and 108, and alerts the family.
7. Switch the language to తెలుగు or हिन्दी, or mix languages: *"sugar tablet ఎప్పుడు వేసుకోవాలి"*.

## What it does

| Feature | Behaviour |
|---|---|
| Ask about tablets | Finds the medicine by purpose (sugar, BP, cholesterol, heart) or by name, with loose spelling. |
| Check doses | "Did I take my morning dose?" answered from the dose log. |
| Reminders | Spoken at each dose time, repeated after 10 minutes, twice. Then an alert goes to the family screen. |
| Confirmation | "taken" is read back and logged only after a yes. It never logs on a guess. |
| Double-dose guard | Blocks and alerts if a logged dose is taken again. |
| New medicines | Family adds one; reminders start immediately; the elder hears an announcement and a "new tablet" note on the first reminder. The elder cannot add or change medicines by voice. |
| Refill alert | When 5 days of tablets remain, the elder is told and the family is alerted. |
| Safety | Only reads the family-entered list. Never suggests doses or medicines. Symptoms go to "call your doctor / 108" plus a family alert. |

## Languages, noise and mistakes

- English, Hindi and Telugu, including mixed sentences. Language is detected per sentence and the reply follows it. Medicine names stay in English.
- Waits 3 seconds after the last word so slow speakers are not cut off.
- Low recognition confidence: "Sorry, please say it again." After a second failure, big buttons appear (Sugar tablet / BP tablet / I took my tablet).
- Nothing heard for 6 seconds: "I cannot hear you. Please speak closer." After two tries a big **Call my family** button appears.
- Offline: reminders and the dose log still work from the device. Speech recognition and family alerts need internet, so the app says so and shows tap buttons.

## Files

- `docker-compose.yml`: serves `public/` with nginx on port 3000
- `public/index.html`, `style.css`: Elder and Family screens
- `public/intents.js`: understanding speech and the dialog (all decisions)
- `public/i18n.js`: sentences in three languages, time formatting, language detection
- `public/store.js`: medicine list, dose log, alerts (saved in the browser)
- `public/app.js`: microphone, speech output, reminder timer, screens

## Honest limits of this prototype

- Data is stored in the browser on one device. Family and elder screens share it only on the same device. A real version needs a small server so a family member's phone can update the elder's phone.
- Reminders fire only while the page is open. A real version needs an installed app or phone-call reminders.
- Family "alerts" are shown on the Family screen. A real version would send SMS or WhatsApp.
- Browser speech recognition accuracy varies by accent. The read-back confirmation exists for this reason.
- Telugu/Hindi voices depend on the phone having those voices installed; the words are always shown on screen too.
