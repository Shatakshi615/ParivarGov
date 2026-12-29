# ParivarGov

One app for a family's government schemes, documents and deadlines. Built for Gemini 4 Sprints, Hyderabad.

## Run it

1. `npm install`
2. Copy `.env.example` to `.env.local` and add your Gemini API key from Google AI Studio.
3. `npm run dev`, then open http://localhost:3000

Other commands: `npm run typecheck`, `npm test`, `npm run build`.

## What it does

| Step | What happens | Route |
| --- | --- | --- |
| Family | Speak or type in English, Hindi or Telugu. Gemini makes a card for each person. | `/api/onboard` |
| Find schemes | Schemes and Deadlines agents search the web together. An orchestrator merges the results, and code keeps only government links. | `/api/discover` |
| Documents | Reads one document and checks it against saved ones, or compares two. | `/api/read-document`, `/api/scan-mismatch` |
| Schemes | Checklist, steps and file sizes, with WhatsApp sharing and reminders. | none |
| Calendar | Family calendar with phone calendar export. | none |
| Check a message | Checks a message. Web addresses are verified in code. | `/api/decode-circular` |
| Ask a question | Answers with sources. | `/api/chat` |

## Design

- Type is Anek by Ek Type (SIL Open Font License), self-hosted in `src/app/fonts`. It covers Latin, Devanagari and Telugu.
- Colours are set once in `src/app/globals.css`. Blue, amber and red are kept for schemes, renewals and compliance.
- Shared parts are in `src/components/kit.tsx` and `src/components/ui.ts`.

## Privacy

- Photos and PDFs are sent to Gemini to be read. This app does not store them.
- ID numbers are masked before anything is saved.
- Family data is kept in this browser only.

## Demo parts

- DigiLocker is a demo. Real access needs partner approval.
- Sign-in only separates families on one browser. It does not verify who you are.

## Scheme data

`data/schemes.json` was last checked on 29 December 2026. `deadlineType` says whether a date is official, expected or only our suggestion.

## Deploy to Cloud Run

`gcloud run deploy parivargov --source . --region asia-south1`

Store the key in Secret Manager and pass it with `--set-secrets GEMINI_API_KEY=your-secret-name:latest`.
