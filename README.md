# ReadAm

> **Read am before you sign am.**

ReadAm helps tenants and land buyers in Calabar and across Nigeria understand a tenancy agreement or a receipt of sale before they sign or pay.

**[Live app](https://readamnaija.vercel.app/)** · **[Demo video]([VIDEO LINK])** · **[Backend code](apps/api)** (same repo) · **[Backend API](https://readam-53gj.onrender.com)**

---

## The problem

A tenant in Ikot Ansa is handed a typed agreement and asked to pay two years' rent today. A family in Akpabuyo buys a plot with a handwritten receipt from someone who says he is the family head. Neither has a lawyer, and both sign under pressure.

Problems like these show up only after the money is gone: a "non-refundable" caution fee, rent the landlord can raise "at his sole discretion", a seller with no proof they may sell, or the same plot sold to more than one buyer. Most people simply have no one to read the paper with them first.

## The solution

1. **Upload:** take a photo of the paper (or upload a PDF), choose tenancy agreement or receipt of sale, and tap **Check document**.
2. **Summary:** read what the paper says in a few plain sentences, in English or Nigerian Pidgin.
3. **Risk flags:** see each problem with its severity, a plain explanation, a question to ask, and the exact words quoted from the paper, or "Not found in your document" when something important is missing.
4. **Checklist:** get the steps to take before you sign or pay, linked to a guide for the state land registry.

## Features

- **Two document types:** tenancy agreements, and receipts of sale or deeds of assignment for land.
- **Overall verdict:** "Do not pay yet", "Proceed with caution", "No major problems found" or "Could not fully read this document".
- **Risk flags from a rule engine:** 27 tenancy rules and 13 sale rules decide what is flagged and how serious it is. For tenancies, the model can also point out a clearly unfair clause that no rule covers.
- **Quotes checked against the document:** a quote is shown only if it is real text read from the paper.
- **"What we read":** landlord, tenant, rent, dates, price and signatures, with "Please double-check" on anything read with low confidence.
- **Compare documents:** upload 2 to 4 papers about the same property (receipt, survey plan, authority letter) to catch mismatched names, plot sizes, prices and locations.
- **English and Nigerian Pidgin:** switch the whole result at any time.
- **Act on it:** draft a WhatsApp, SMS or email to the landlord or seller, download a PDF summary for a lawyer, and add key dates to your calendar.
- **Land registry guides** for Cross River and Lagos.
- **Built for phones:** photos are shrunk to about 2 MB before upload, several page photos become one PDF, and the app can be installed and opened offline.
- **Accessible:** read aloud, keyboard and screen-reader support, and severity always shown in words, not by colour alone.

## Built during the sprint (14 to 16 Dec 2026)

Taken from the git history. The sprint started on Monday 14 December 2026 at 4:00 PM WAT.

**15 December**
- Moved the frontend and backend into one repository (npm workspaces).
- Backend: the document comparison endpoint (`/api/compare`) and its comparison engine.
- Backend: survey plan and authority letter rules, used when comparing documents.
- Backend: the message drafting endpoint (`/api/message`) and key-date extraction.

**16 December**
- Connected the web app to the real API and removed the mock API; reworked results and error handling.
- Backend: 14 new tenancy rules (fees, advance rent, entry without notice, automatic renewal, waived rights and more) with English and Pidgin copy.
- Backend: two new sale rules (no survey plan referenced, payment not itemised).
- Backend: the fallback model check for unfair tenancy clauses.
- Backend: Pidgin output for the summary, flags and checklist, and fixes for duration versus advance rent.
- Backend: startup within seconds on Render, and clear JSON errors for every upload problem.
- Results: the "No major problems found" state, with the checklist shown first as "Before you sign or pay".
- New logo, favicon and app icons.
- Calmer loading screens and page transitions.

## Before the sprint

Before 14 December, 4:00 PM WAT:

- **6 December:** product requirements document (PRD) and design.
- **11 December:** web app set-up (Vite, React, TypeScript) and the first landing, upload, processing, results and error screens.
- **12 December:** first API: upload validation, image handling, the `/api/analyze` and `/api/explain` endpoints, the first tenancy and sale rules, the model clients and the Dockerfile.
- **13 December:** web app upload flow, photo compression, Pidgin text and a mock API.
- **14 December (morning):** web app features built against the mock API: compare screens, read aloud, the PDF summary, message drafting, key dates, registry guides and offline install.

## Tech stack

| Part | Built with |
|---|---|
| Web app ([apps/web](apps/web)) | React 18, TypeScript, Vite, Tailwind CSS, Zod, jsPDF, Web Speech API, PWA with Workbox (vite-plugin-pwa) |
| API ([apps/api](apps/api)) | Node.js 22, Express 5, TypeScript, Zod, multer, sharp, pdf-to-img, heic-convert, pino |
| AI model | Meta Model API (Muse Spark) by default, or Google Gemini, chosen with `MODEL_PROVIDER` |
| Hosting | Web app on Vercel, API on Render (Docker) |
| Tests | 273 API tests with Vitest. They need no API key and no network |

## Architecture

One repository with two apps. The web app runs in the browser and calls the API over HTTPS. The model never decides what is risky: it reads the paper and writes the wording, while plain code decides which flags fire.

```mermaid
flowchart LR
    U[Phone browser<br/>ReadAm web app<br/>Vercel] -- photo or PDF --> V
    subgraph API[ReadAm API on Render]
        V[Validate<br/>type, size, pages] --> N[Normalise<br/>upright JPEG pages]
        N --> X[Extract<br/>model reads the fields]
        X --> R[Rule engine<br/>decides the flags]
        R --> E[Explain<br/>model writes English or Pidgin]
    end
    X <--> M[(Model API<br/>Meta or Gemini)]
    E <--> M
    E -- summary, flags, checklist --> U
```

1. The web app shrinks photos on the phone and sends one file with the document type and language.
2. The API checks the real file type, size and page count, then turns every page into an upright JPEG.
3. The model reads the fields, each with a confidence score and the source text.
4. The rule engine decides which flags fire and how serious they are, and builds the checklist.
5. The model writes the summary and explanations. If that fails, fixed English or Pidgin copy is used, so the result still arrives.

## Getting started

**Prerequisites:** Node.js 22.13 or later, and an API key for the Meta Model API or Google Gemini.

Clone this repository, then from its root folder run:

```bash
npm install
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```

Set at least the model key in `apps/api/.env`. Every variable has a default or can stay empty; the example files explain each one.

| File | Variables |
|---|---|
| `apps/api/.env` | `MODEL_PROVIDER`, `MODEL_API_KEY`, `GEMINI_API_KEY`, `MODEL_ID`, `MODEL_REASONING_EFFORT`, `MODEL_THINKING_LEVEL`, `FRONTEND_ORIGIN`, `PORT`, `RATE_LIMIT_PER_HOUR`, `EXPLAIN_RATE_LIMIT_PER_HOUR`, `COMPARE_RATE_LIMIT_PER_HOUR`, `MESSAGE_RATE_LIMIT_PER_HOUR`, `RESULT_TTL_SECONDS`, `RESULT_CACHE_MAX`, `MODEL_TIMEOUT_MS`, `REQUEST_TIMEOUT_MS`, `COMPARE_TIMEOUT_MS`, `TRUST_PROXY`, `BLUR_THRESHOLD`, `LOG_LEVEL` |
| `apps/web/.env.local` | `VITE_API_BASE_URL` (leave empty locally: the dev server forwards `/api` to the local API) |

Run from the repository root:

| Command | What it does |
|---|---|
| `npm run dev` | Runs the API (port 8080) and the web app (http://localhost:5173) together |
| `npm run dev:api` / `npm run dev:web` | Runs one app |
| `npm run build` | Builds both apps |
| `npm run typecheck` | Type-checks both apps |
| `npm test` | Runs the API tests |

**Deploying:**
- **Web app (Vercel):** set the root directory to `apps/web` and `VITE_API_BASE_URL` to the API URL.
- **API (Render):** use the Docker runtime with Dockerfile path `apps/api/Dockerfile` and the repository root as the build context. Set the model key and set `FRONTEND_ORIGIN` to the web app URL.

## Security and privacy

- **No keys in the repo:** keys live only in `.env` files, which git ignores. Only `.env.example` files with empty values are committed. The model key is used only by the API and never reaches the browser.
- **Uploads stay in memory:** files are never written to disk or stored. Page images are dropped as soon as the fields are read.
- **Short-lived results:** the API keeps the fields and flags (never images) in memory for 10 minutes by default, so the language switch and message drafts work. There are no accounts and no database.
- **Logs carry no document content:** no document text, names, file names or model output.
- **Hardened API:** only the frontend's own address may call it (CORS), security headers (helmet), per-IP rate limits, real file-type checks, and `no-store` caching on results.
- **Not legal advice:** ReadAm never calls a document legal, illegal, valid or fraudulent, and never says it is safe to sign. It helps you ask better questions before you pay.

## Scalability and next steps

- **Deployed:** the web app is on Vercel and the API on Render, both built from this repository.
- **More instances:** move the 10-minute result cache from memory to a shared store such as Redis, so the API can run on several instances.
- **More languages:** Efik, Yoruba, Hausa and Igbo, and a review of the Pidgin copy by native speakers.
- **More states and documents:** registry guides beyond Cross River and Lagos, and more document types, such as a Certificate of Occupancy.
- **Lawyer referral:** let users send the PDF summary to a vetted local lawyer for a paid review.

## AI tools used

We used Claude (Anthropic) for code cleanup and for adding clear comments to the codebase.

Inside the product, ReadAm uses the Meta Model API or Google Gemini to read documents and write explanations.

## Team

| Name | Role |
|---|---|
| Adekeye Samuel Adebola | Frontend developer |
| Adekanbi Emmanuel | Backend developer |

## Acknowledgements

Thanks to the **TCC Hackathon 2026**, **Tech Conference Calabar** and the **Calabar Tech Community**.

---

ReadAm gives information to help you ask better questions. It is not legal advice.
