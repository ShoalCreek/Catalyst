# Business Builder (72-hour version)

A phone-first web app that walks a disciple maker through building an investor-ready business proposal, one question at a time. It produces three English documents for investors: a one-page summary, a 12-slide pitch deck and a full report with 3-year projections.

The app lives in [`app/`](app/). It is plain HTML, CSS and JavaScript with no build step and no server.

## What it does

- **19 steps in 5 stages** (Start, Discover, Define, Develop, Deliver, Review). Mid and scalable tiers get extra steps for team, cash controls, proving one unit and a growth plan.
- **Three business tiers.** The scalable tier stays locked unless the builder has run a profitable business for 12 months or more, and a coach must verify it before sign-off.
- **Model library** of 9 starter business models (3 per tier) plus "My own idea". Each has margin ranges, ramp-up and growth benchmarks. These are starter assumptions: replace them with local data.
- **Questions in English, with French or Swahili shown underneath.** The French and Swahili are first drafts and need a native speaker's check.
- **Coach checks**: missing answers, fewer than 10 interviews, margins outside the benchmark, missing common costs, prices far above competitors, cash running out, a loan too heavy for profit, fewer than 3 risks, no reporting promise.
- **Projections**: 36 months with expected, bad-year (sales down 30%, costs up 15%) and good-year cases, plus break-even, the month the business covers the builder's monthly gap, and the amount returned to the investor under a loan, a revenue share or equity.
- **Works offline** after the first visit, and can be installed to the home screen. Answers and photos stay on the phone.
- **Share file**: exports one `.json` file (photos included) to send over WhatsApp or email. The coach opens it with "Open a proposal file".
- **Coach mode** (home screen setting): shows "English version for investors" boxes under each written answer, the scalable-tier verification, coach notes and the sign-off. Documents say DRAFT until the coach signs off.
- **Safety**: neutral app name; an option to leave the disciple making impact story out of the documents; photos are re-encoded, which strips location data.
- **Offline alternatives** for builders who can't use the app: a printable question guide (`app/guides/question-guide.html`) and a WhatsApp voice-note script (`app/guides/whatsapp-script.html`).

## Not in this version

Live AI coaching, audio intake, translated documents, Hindi and Spanish, a coach dashboard, and syncing to a server. The coach is the bridge: builders send files, and coaches review, rewrite in English and sign off.

## Run it

Any static host works. To try it on a computer:

```
cd app
python3 -m http.server 8000
# open http://localhost:8000
```

To put it online, upload the `app/` folder to any static host (Vercel, Netlify, Cloudflare Pages or GitHub Pages). It must be served over HTTPS for offline use and home-screen install.

When you change any file, bump `VERSION` in `app/sw.js` so phones pick up the new version.

## Files

| File | What it holds |
| --- | --- |
| `app/js/data.js` | Business models, tiers and every step's questions (edit questions and benchmarks here) |
| `app/js/engine.js` | Projections and coach checks |
| `app/js/app.js` | The screens |
| `app/js/store.js` | Saving on the phone (localStorage for answers, IndexedDB for photos) |
| `app/js/exports.js` | The one-pager, deck and report |
| `app/guides/` | Printable guide and WhatsApp script, built from the same questions |
