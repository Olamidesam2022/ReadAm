# ReadAm

> **Read am before you sign am.**

ReadAm helps people in Nigeria understand tenancy agreements, receipts of sale and deeds **before they sign or pay**. Snap a photo of the paper and, in under a minute, get a plain-language summary, the risky clauses quoted word for word from the document, and a checklist of what to verify. It works in **English or Nigerian Pidgin**, and it can read the result aloud.

**Live demo:** (add the deployed link here)

---

## The problem

Most property deals in Nigeria run on informal paper: a typed tenancy agreement, a handwritten receipt, a deed from a "family head". People sign them under pressure, often without a lawyer, and find the problems only after the money is gone:

- two years' rent demanded upfront, with a caution fee that is "non-refundable"
- a landlord who can raise the rent "at any time at his sole discretion"
- a seller with no proof they are allowed to sell, or no title document mentioned at all
- a receipt, a survey plan and an authority letter that quietly disagree about the plot size

ReadAm puts a careful second reader in everyone's pocket.

## What it does

| | |
|---|---|
| **Plain summary** | What the paper says, in a few sentences, in English or Pidgin |
| **Overall verdict** | "Do not pay yet", "Proceed with caution", "No major red flags" or "Could not fully read this document" |
| **Risk flags** | Every problem with its severity, an explanation, and the exact words from the paper, or "Not found in your document" when something important is missing |
| **What we read** | The landlord, tenant, rent, dates, price and signatures it found, with "Please double-check" on anything it was unsure of |
| **Checklist** | Steps to take before paying, linked to a guide for your state's land registry |
| **Compare documents** | Upload 2 to 4 papers about the same property; mismatched names, plot sizes, prices and locations are flagged |
| **Act on it** | Draft a WhatsApp, SMS or email to the landlord or seller, download a PDF summary for a lawyer, add key dates to your calendar |
| **Accessible** | Read aloud, keyboard and screen-reader friendly, severity always in words and never by colour alone |

## How it works: AI extracts, rules decide, AI explains

```mermaid
flowchart LR
    A[Photo or PDF] --> B[Validate<br/>type, size, pages]
    B --> C[Normalise<br/>upright JPEG pages]
    C --> D[AI extracts<br/>fields + confidence]
    D --> E[Rule engine decides<br/>which flags fire]
    E --> F[AI explains<br/>in English or Pidgin]
    F --> G[Results]
```

The model never decides what is risky. A **deterministic rule engine** does: 24 rules for tenancy agreements and sales, 13 more for survey plans and authority letters, plus a comparison engine for multi-document checks. That is what makes ReadAm trustworthy:

- **No invented problems.** A flag fires only when a rule matches what was read, and its severity comes from the rule, not the model.
- **Proof on the page.** Every quote is checked to be real text from the document.
- **Honest about uncertainty.** Anything read with low confidence is shown as "not found" or marked "Please double-check". A blurry photo is reported as hard to read, with a prompt to retake it.
- **Careful wording.** ReadAm never calls a document legal, illegal, valid or fraudulent, and never says it is safe to sign. It helps you ask better questions; it is not legal advice.

## Built for the people who need it

- **Pidgin, written naturally**, not word for word; switch language at any time on the results.
- **Cheap phones and slow data:** photos are shrunk to about 2 MB before upload, and several page photos are combined into one PDF on the phone.
- **Installable and offline-ready:** a PWA that opens without internet.
- **Private by design:** no accounts and no database. Uploads live only in memory and are dropped once read; results expire after 10 minutes.

## Tech stack

| Part | Built with |
|---|---|
| **Web app** ([apps/web](apps/web)) | React 18, TypeScript (strict), Vite, Tailwind CSS, Zod, jsPDF, Web Speech API, Workbox PWA |
| **API** ([apps/api](apps/api)) | Node.js, Express 5, TypeScript, Zod, sharp and pdf-to-img for images, Meta Model API (Muse Spark) or Google Gemini |
| **Quality** | Over 200 API tests that need no API key or network, strict type checks, and one shared response contract checked on both sides |

## Run it locally

Requires **Node 22.13+**.

```bash
npm install                                  # installs both apps from the root
cp apps/api/.env.example apps/api/.env       # add MODEL_API_KEY (or GEMINI_API_KEY)
cp apps/web/.env.example apps/web/.env.local # leave VITE_API_BASE_URL empty locally
npm run dev                                  # API on :8080, web on http://localhost:5173
```

| Script | Does |
|---|---|
| `npm run dev` | Runs the API and the web app together |
| `npm run dev:web` / `npm run dev:api` | Runs one app |
| `npm run build` | Builds both apps |
| `npm run typecheck` | Type-checks both apps |
| `npm test` | Runs the API tests |

Always run `npm install` from the repo root; there is one lockfile. To add a package to one app: `npm install <pkg> -w @readam/web` (or `-w @readam/api`).

## Deploying

- **Web (Vercel):** set the project's Root Directory to `apps/web` and `VITE_API_BASE_URL` to the API's URL.
- **API (Render, Railway or Docker):** build from the repo root with `docker build -f apps/api/Dockerfile -t readam-api .`, set the model key, and set `FRONTEND_ORIGIN` to the web app's URL.

## Repository

```
apps/
  web/   the PWA: upload, results, compare, read aloud, registry guides   (README: apps/web/README.md)
  api/   the API: validation, extraction, rule engine, explanations       (README: apps/api/README.md)
```

The app READMEs cover the API contract, every environment variable, the rule set and the tests in detail.

---

ReadAm gives information to help you ask better questions. It is not legal advice.
