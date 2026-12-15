# ReadAm

> Read am before you sign am.

ReadAm helps people in Nigeria understand informal property papers (tenancy agreements, receipts of sale, deeds) before they sign or pay. The user uploads a photo or PDF and gets a plain-language summary, risk flags, and a "verify before you pay" checklist, in English or Nigerian Pidgin. They can also compare 2 to 4 papers about the same property, draft a message to the other side, save the result as a PDF for a lawyer, add key dates to a calendar, listen to the result, and read a guide to checking land papers with a state registry. Every result starts with an overall risk level, and the app can be installed on a phone and opened offline.

The app runs fully on a mock API by default. Switching to the real backend is a single environment variable (see [Environment variables](#environment-variables)).

## Routes

| Path | Screen |
| --- | --- |
| `/` | Landing page (`src/screens/LandingScreen.tsx`) |
| `/check` | The document checker: one document, or "Compare documents" for 2 to 4 (upload, processing, results) |
| `/registry-guide` | State registry guide: list of states with search |
| `/registry-guide/:state` | Guide for one state (`cross-river`, `lagos`). An unknown state shows "We do not have a guide for this state". |
| anything else | 404 |

Your host must serve `index.html` for `/check` and `/registry-guide/*` (SPA fallback). `npm run dev` and `npm run preview` already do this, and [vercel.json](vercel.json) sets it up on Vercel.

## Run it

Requires Node 18+ (developed on Node 24).

```bash
npm install
npm run dev        # http://localhost:5173, mock API
npm run build      # typecheck + production build into dist/
npm run preview    # serve the production build
npm run typecheck  # strict TypeScript only (the app and the service worker)
```

## Environment variables

Copy `.env.example` to `.env`.

| Variable | Default | Meaning |
| --- | --- | --- |
| `VITE_USE_MOCK` | `true` | Uses the in-browser mock API. Set it to exactly `false` to call the real backend. |
| `VITE_API_BASE_URL` | empty | Base URL of the real API, with no trailing slash, e.g. `https://api.readam.ng`. Empty means same origin. Only used when `VITE_USE_MOCK=false`. |

Both are read at **build time**. The unused transport is removed from the bundle: a live build contains no fixtures. The production HTML gets a Content-Security-Policy whose `connect-src` allows only `'self'` and the origin of `VITE_API_BASE_URL`.

## Mock scenarios (development only)

In `npm run dev`, add `?mock=NAME` to the `/check` URL to force a scenario. The parameter is ignored in production builds, where the parsing code is removed entirely. Reload after changing it.

Without `?mock`, the mock returns the **flagged tenancy** fixture for "Tenancy agreement" and the **flagged sale** fixture for "Receipt of sale or deed", after about 10 seconds (1.6 s upload plus 8.4 s processing).

| `?mock=` | What you see |
| --- | --- |
| `FLAGGED_TENANCY` | Flagged tenancy: rent changeable at the landlord's discretion (long quote, truncated), no notice period, no witness, unclear caution refund, repairs. |
| `FLAGGED_SALE` | Flagged receipt of sale (Mr E. Okon to Emeka Bassey, Calabar): 3 high flags, 1 medium. |
| `RISK_STOP` | Risk level "Do not pay yet". A tenancy gets 2 high flags; a sale gets 1 critical flag. |
| `RISK_CAUTION` | Risk level "Proceed with caution": 1 high flag and some medium ones. |
| `RISK_CLEAR` | Risk level "No major red flags": low flags only. |
| `RISK_UNREADABLE` | Risk level "Could not fully read this document", with a high flag still counted. |
| `CLEAN` | Clean tenancy with low flags only. Shows the green risk level and the green "No major red flags found" note. |
| `PARTIAL` | Poorly read paper: 4 fields "Not found in document", low-confidence hints, and the risk level "Could not fully read this document". |
| `EMPTY_FLAGS` | Result with no flags (empty state plus green note). |
| `EMPTY_CHECKLIST` | Result with an empty checklist (empty state). |
| `SLOW` | Answers after 22 s, so stage 3 is visible. |
| `SLOW_NOTICE` | Answers after 38 s. Shows the 30-second "taking longer than usual" notice. |
| `TIMEOUT` | Never answers. The client times out at 60 s and shows "This took too long." with Retry and Cancel. |
| `BAD_FILE_TYPE` | 415: dropzone error, unsupported format. |
| `FILE_TOO_LARGE` | 413: dropzone error, over 50 MB. |
| `TOO_MANY_PAGES` | 413 `FILE_TOO_LARGE` with a "pages" message: dropzone error, more than 10 pages. |
| `UNREADABLE_IMAGE` | 422: "Too blurry to read" screen with a retake tip. |
| `WRONG_DOC_TYPE` | 422: "This does not look like a tenancy agreement" (or the sale variant, depending on the chosen type). |
| `RATE_LIMITED` | 429 with `Retry-After: 90`: a countdown, and Try again stays disabled until it ends. |
| `MODEL_FAILURE` | 502: "Something went wrong on our side." |
| `INTERNAL_ERROR` | 500: same server-error screen. |
| `INVALID_RESPONSE` | 200 with a body that fails the Zod schema, treated as a server failure. |
| `NETWORK_ERROR` | Network failure: "Connection lost" screen. |
| `REQUEST_EXPIRED` | Analysis succeeds; switching language then returns 410, which shows the expired screen. |
| `EXPLAIN_FAIL` | Analysis succeeds; switching language fails with the toast "Could not switch language. Try again." |
| `CAMERA_DENIED` | "Take a photo" shows the camera-denied message and opens the file picker instead. |
| `COPY_FAIL` | "Copy summary" fails with the error toast. |
| `MESSAGE_ERROR` | Draft a message fails, with a Try again button. |
| `MESSAGE_EXPIRED` | Draft a message returns 410: "This result has expired" with Upload again. |
| `NO_DATES` | `keyDates` is an empty list: the Key dates card says no dates were found. |
| `DOWNLOAD_FAIL` | Making the PDF or the calendar file fails, with an error message. |
| `SPEECH_UNSUPPORTED` | The browser cannot read aloud: every Listen button is hidden. |
| `SPEECH_NO_VOICE` | The browser has no English voice: the player explains this. |
| `SPEECH_ERROR` | Reading aloud stops with an error and can be tried again. |
| `COMPARE_MISMATCH` | Compare: mismatches found. Also the default without `?mock`. 2, 3 or 4 documents give 2, 3 or 4 mismatches. |
| `COMPARE_STOP` | Compare: "Do not pay yet" because of serious mismatches. Same data as `COMPARE_MISMATCH`. |
| `COMPARE_MATCH` | Compare: everything matches. With a sale document the level is still "Do not pay yet", because that document has its own high flags. Use `RISK_CLEAR` for a green comparison. |
| `COMPARE_PARTIAL` | Compare: the last document could not be read. "Replace this document" keeps the others. The next try works, so the whole path can be tested. |
| `COMPARE_TOO_MANY` | Compare: the server answers `TOO_MANY_FILES`. |
| `COMPARE_TOTAL_SIZE` | Compare: the server answers 413 `TOTAL_SIZE_EXCEEDED`. |
| `OFFLINE` | Forces the offline banner, and Analyse is disabled. (Real offline detection also works: DevTools, Network, Offline.) |

These scenarios also work in "Compare documents": the four `RISK_*` ones, `SLOW_NOTICE`, `TIMEOUT` (120 s there), `BAD_FILE_TYPE`, `FILE_TOO_LARGE`, `TOO_MANY_PAGES`, `RATE_LIMITED`, `INTERNAL_ERROR`, `INVALID_RESPONSE`, `NETWORK_ERROR`, `REQUEST_EXPIRED`, `EXPLAIN_FAIL`, `OFFLINE`.

The mock `keyDates` are worked out from today's date, so "Overdue", "Due soon" and "Upcoming" always show. `FLAGGED_SALE` leaves `keyDates` out, which hides the card.

Other development flags, which can be combined, e.g. `?mock=TIMEOUT&timescale=0.05`:

- `?timescale=0.05` speeds up every timer (stages, slow notice, timeout, mock delays) by the given factor. Useful for testing timing states quickly.
- `?intro=1` always shows the "How ReadAm works" modal.

States that need no flag:

- **Upload validation:** pick a `.txt` file (wrong format), a 0-byte or non-PDF `.pdf` (corrupt), a PDF with more than 10 pages, a file over 50 MB, or an image under 600 px on the long edge (too small).
- **Inline errors:** press Analyse with nothing chosen to see both inline errors.
- **Pidgin:** use the language toggle at any time.
- **404:** visit any other path, e.g. `/foo`.
- **Compare validation:** in "Compare documents", add the same file twice (duplicate warning), a file over 10 MB, files over 25 MB in total, or start a third slot without finishing it.
- **Unknown state:** `/registry-guide/kano`.
- **Share button:** only shown where the browser can share PDF files (mostly phones).

## Overall risk level

A banner at the top of every result shows one of four levels, a reason and a next step. The browser works it out from the normal API response. The first rule that fits wins:

| Level | One document | Comparing documents |
| --- | --- | --- |
| Could not fully read this document (grey) | `readQuality` is `poor`, or more than 3 summary fields are empty | Any document failed or fits the rule on the left, or nothing could be compared |
| Do not pay yet (red) | 2 or more high flags, or 1 critical high flag | The same, counting the flags of all documents together, or 1 high mismatch |
| Proceed with caution (amber) | 1 high flag, or 2 or more medium flags | The same, or any mismatch |
| No major red flags (green) | Everything else | Everything else |

Critical flag ids: `S-SELLER-CAPACITY`, `S-TITLE-NOT-REFERENCED`, `S-SIG-SELLER`, `T-SIG-LANDLORD`.

To change a number or an id, edit [src/lib/riskRules.ts](src/lib/riskRules.ts). The logic is in `getRiskLevel` and `getCompareRiskLevel` in [src/lib/risk.ts](src/lib/risk.ts), and the wording is under `risk` in [src/lib/i18nFeatures.ts](src/lib/i18nFeatures.ts). Keep to the wording rules: never say legal, illegal, valid, invalid, fraudulent or safe to sign, and always follow "No major red flags" with the reminder to verify.

The level is also the first line of "Copy summary", a box at the top of the lawyer PDF and the printed page, and the first thing "Listen to everything" reads.

## Installable app and offline use

ReadAm is a PWA. The service worker ([src/sw.ts](src/sw.ts), built with vite-plugin-pwa and Workbox) exists **only in production builds**, so `npm run dev` and the `?mock=` URLs are not affected.

### What is cached

| Cache | Contents | When |
| --- | --- | --- |
| `readam-shell-<version>` (about 730 KB) | The page, scripts, styles, fonts and icons. This covers the landing page, "How ReadAm works", the upload and result screens and the registry guide. | First visit |
| `readam-lazy-<version>` | The read-aloud code (2 KB) | The first time a result opens |
| `readam-lazy-<version>` | The PDF code and its fonts | The first time a PDF is made |

`<version>` comes from the list of files in the build, so each release has its own caches.

### What is deliberately not cached

- Anything under `/api/`: always the network, never stored.
- Uploaded documents, results, drafted messages, notes, PDFs and calendar files. They stay in memory only, as before.
- There is no IndexedDB, analytics, push, background sync or extra permission.

Offline, the landing page and guides work, unknown addresses show the normal 404, and Analyse is disabled with "Analysis needs an internet connection. Reading guides works offline." Anything else that cannot be loaded shows [public/offline.html](public/offline.html).

### How updates work

1. The browser checks `sw.js` when the app opens, and at most once an hour when the user comes back to it.
2. A new version downloads in the background and waits. The user sees "A new version is available" with a Refresh button. During an upload or analysis nothing is shown until it ends.
3. The new version is used only after Refresh, or by itself on the landing page after 30 seconds without input or when the tab is hidden. It does not do this if another ReadAm tab has a file or a result.
4. The old version's caches are then deleted.

### How to test it

```bash
npm run build
npm run preview    # localhost counts as secure, so the service worker runs
```

- **Installability:** in Chrome or Edge, open DevTools, Application, Manifest. It lists any problem. The "Install app" button appears in the landing page footer once the browser allows installing.
- **Offline:** load the page once, tick Offline in DevTools (Network), then reload `/`, `/registry-guide/lagos` and `/check`.
- **Update:** keep the page open, change some text, build again, then reload once. The toast appears.
- **Lighthouse:** version 12 removed the PWA category. Use `npx lighthouse@11 http://localhost:4173/`.
- **iPhone:** open the HTTPS site in Safari. "Install app" shows the steps, because iOS has no install prompt.

To remove a test copy, use DevTools, Application, Storage, "Clear site data".

### Hosting

Production **must use HTTPS**, or browsers will not install the app or run the service worker. [vercel.json](vercel.json) sends `no-cache` for `sw.js` and the manifest, a one-year cache for the hashed files in `/assets/`, and `index.html` for app routes. On another host, set the same rules.

## API contract

The mock and the real backend go through the **same** client code: transports return raw `{ status, body, retryAfter }` and `src/api/client.ts` validates with Zod and maps errors. The schemas in [src/api/schemas.ts](src/api/schemas.ts) are the source of truth.

### `POST /api/analyze` (multipart: `file`, `docType` = `tenancy`|`sale`, `lang` = `en`|`pcm`)

```jsonc
{
  "requestId": "string",
  "docType": "tenancy" | "sale",     // the schema also accepts "survey_plan" | "authority_letter"
  "lang": "en" | "pcm",
  "readQuality": "good" | "fair" | "poor",
  "fields": {
    "parties":  { "value": "string" | null, "confidence": 0.0-1.0 },
    "property": { "value": "string" | null, "confidence": 0.0-1.0 },
    "amount":   { "value": "string" | null, "confidence": 0.0-1.0 },
    "duration": { "value": "string" | null, "confidence": 0.0-1.0 },
    "keyDates": { "value": "string" | null, "confidence": 0.0-1.0 },
    "signatures": { "firstParty": true|false|null, "secondParty": true|false|null, "witness": true|false|null }
  },
  "summary": "string",
  "flags": [{
    "id": "string", "severity": "high" | "medium" | "low",
    "title": "string", "explanation": "string",
    "quote": "string" | null, "missing": true|false,
    "whyItMatters": "string"            // optional, see "Contract decisions"
  }],
  "checklist": [{ "id": "string", "text": "string" }],
  "keyDates": [{                         // NEW, optional
    "id": "string",
    "label": "string",                   // in the requested language
    "type": "rent_due" | "tenancy_end" | "notice_deadline" | "payment_due" | "document_date" | "other",
    "date": "YYYY-MM-DD" | null,         // null when the date cannot be worked out
    "rawText": "string",                 // the words on the paper; shown when date is null
    "confidence": 0.0-1.0                // below 0.6 shows "Hard to read. Check this."
  }],
  "disclaimer": "string"
}
```

`keyDates`: leave it out and the Key dates card is hidden; send `[]` and the card says no dates were found. Send `null` for a date you are not sure about instead of guessing.

### `POST /api/explain` (JSON `{ requestId, lang }`)

```jsonc
{
  "summary": "string",
  "flags": [{ "id", "title", "explanation", "whyItMatters"? }],
  "checklist": [{ "id", "text" }],
  "keyDates": [{ "id", "label" }],                       // NEW, optional: translated labels
  "comparisons": [{ "id", "title", "explanation" }]      // NEW, optional: only for a requestId from /api/compare
}
```

Only the explanation text is replaced. Fields, severities, dates and quotes stay from the first response, and no file is uploaded again.

It must also accept a `requestId` from `/api/compare`. Then `flags` covers the flags of **every** document in one list.

### `POST /api/message` (JSON), new

Writes a message the user can edit and send themselves. The frontend never sends it.

```jsonc
// request
{
  "requestId": "string",                 // from /api/analyze or /api/compare
  "flagIds": ["string"],                 // at least one
  "recipient": "landlord" | "seller" | "agent" | "other",
  "channel": "whatsapp" | "sms" | "email",
  "tone": "polite" | "firm",
  "lang": "en" | "pcm"                   // language of the message; can differ from the screen
}
// response
{
  "subject": "string" | null,            // only used for email; null for whatsapp and sms
  "body": "string"                       // plain text, not empty
}
```

- Keep `sms` bodies short. Over 160 characters the screen warns that it will go as 2 or more messages.
- Write questions and requests only. Never say that a clause or document is illegal or invalid, in either tone.
- Do not put a phone number, an email address or the user's name in the text.
- Errors: 410 `REQUEST_EXPIRED`, 429 `RATE_LIMITED`; anything else shows "try again". The client gives up after 30 s.

### `POST /api/compare` (multipart), new

Repeated parts `files[]` and `docTypes[]` in the same order (2 to 4 of each), plus `lang`. The first `docTypes[]` belongs to the first `files[]`.

`docTypes[]` is `tenancy` | `sale` | `survey_plan` | `authority_letter` (power of attorney or family letter). The same type can be sent twice.

```jsonc
{
  "requestId": "string",
  "lang": "en" | "pcm",
  "documents": [{
    "index": 0,                          // position in files[], from 0
    "docType": "tenancy" | "sale" | "survey_plan" | "authority_letter",
    "readQuality": "good" | "fair" | "poor",
    "error": { "code": "string", "message": "string" } | null,
    "fields": { /* same as /api/analyze */ } | null,   // null when error is set
    "flags": [ /* same as /api/analyze */ ]
  }],
  "comparisons": [{
    "id": "string",
    "field": "string",                   // free text, e.g. "seller_name"; the UI never depends on it
    "severity": "high" | "medium" | "low",
    "status": "mismatch" | "match" | "unverifiable",
    "title": "string",                   // e.g. "Plot size"
    "explanation": "string",
    "values": [{ "docIndex": 0, "value": "string" | null, "quote": "string" | null }]
  }],
  "summary": "string",
  "checklist": [{ "id": "string", "text": "string" }],
  "disclaimer": "string"
}
```

- **One unreadable document does not fail the request.** Answer 200, put the problem in that document's `error` and set its `fields` to `null`. The user can then replace only that document. Codes with their own text: `UNREADABLE_IMAGE`, `WRONG_DOC_TYPE`, `BAD_FILE_TYPE`, `FILE_TOO_LARGE`. Any other code shows a general message.
- **Flag `id`s must be unique across the whole response**, not only inside one document. Messages and translations look flags up by `id`.
- New fields can be compared at any time without a frontend change: the UI shows `title`, `explanation` and `values` as sent.
- Use `unverifiable` when a detail is missing from some documents. Do not report it as a match.
- Never say or suggest that a fraud happened. Use wording like "These details do not match. Ask the seller to explain."
- Limits the client checks first: 2 to 4 files, 10 MB each, 25 MB in total. Accept request bodies a little over 25 MB.
- The client waits 120 s after the upload before it shows the timeout screen.

### Errors: `{ "error": { "code", "message", "retryable" } }`

| Code (status) | UI |
| --- | --- |
| `BAD_FILE_TYPE` (415) | Dropzone error: unsupported format |
| `FILE_TOO_LARGE` (413) | Dropzone error: too large, or too many pages if `message` contains "page" |
| `UNREADABLE_IMAGE` (422) | "Too blurry to read" screen |
| `WRONG_DOC_TYPE` (422) | Wrong document type screen |
| `TOO_MANY_FILES` (any 4xx), compare only | Upload screen: "You can compare up to 4 documents at a time" |
| `TOTAL_SIZE_EXCEEDED` (413), compare only | Upload screen: over 25 MB in total |
| `RATE_LIMITED` (429) | Rate-limited screen, honouring `Retry-After` (seconds or HTTP date) |
| `MODEL_FAILURE` (502), `INTERNAL_ERROR`, any other 5xx or unknown code | Server error screen |
| `REQUEST_EXPIRED` (410) | Expired screen |
| Unknown code | Falls back on HTTP status: 410, 413, 415, 429, else server error |
| No response / offline | "Connection lost" screen plus the offline banner |
| 2xx that fails its schema | Server error screen |
| No response within 60 s of processing (120 s for compare) | Timeout screen |

### Contract decisions for the backend developer

1. **`whyItMatters` (optional string on each flag)** is an addition. The spec asks for an expandable "Why this matters" on each flag, but the contract has no field for it. If it is missing, the section is hidden.
2. **`fields` keys** are `parties`, `property`, `amount`, `duration`, `keyDates`. For a `sale`, `duration` is not shown.
3. **`signatures`** is `{ firstParty, secondParty, witness }`, each `true`, `false` or `null` (unclear). First party means landlord or seller; second party means tenant or buyer.
4. **Too many pages** uses `FILE_TOO_LARGE` (as specified). The client tells it apart from "too large" by the word "page" in `message`. A dedicated code would be more robust.
5. **CORS:** the API must send `Access-Control-Expose-Headers: Retry-After`, or the browser hides that header.
6. The frontend compresses JPEG/PNG to JPEG (max 2000 px long edge, quality 0.85, about 2 MB), so `file` may arrive as `name.jpg` even when a PNG was picked. HEIC and PDF are sent unchanged.
7. **Upload size:** files up to **50 MB** are sent (mainly scanned PDFs; photos are compressed to about 2 MB first). The API and any proxy in front of it must accept request bodies of at least 50 MB (e.g. nginx `client_max_body_size 55m`); many servers reject large requests by default.
8. **`requestId` lifetime:** `/api/message` and `/api/explain` both need the stored result. Keep it long enough for someone to read and decide (an hour or more), then answer 410 `REQUEST_EXPIRED`.
9. **No API changes** are needed for the risk level or the installable app. One thing to check: the critical-flag rule only works if the API sends exactly `S-SELLER-CAPACITY`, `S-TITLE-NOT-REFERENCED`, `S-SIG-SELLER` and `T-SIG-LANDLORD` as flag `id`s, with severity `high`. In `/api/compare`, where ids must be unique, put the document first with a colon, e.g. `d1:S-SIG-SELLER`.
10. **HTTPS:** serve production over HTTPS, the API included. If the API shares the site's address, keep it under `/api/`, which the service worker never touches.

### Assumptions made in the frontend

Where the spec left a choice open, this is what was built.

**Draft a message**
- Only the button for the chosen channel is shown ("Open in WhatsApp", "Open in SMS" or "Open in email"), next to Copy. No phone number or address is filled in.
- The recipient starts as Landlord for a tenancy and Seller for everything else.

**PDF for a lawyer**
- Print and Share are inside the "Summary for a lawyer" window, so notes and name are included in them too.
- Print uses a print layout of the page, not the PDF file.

**Key dates**
- "Overdue" is only for dates you must act on (rent, payment, notice, end of tenancy). A past signing date or other date shows a neutral "Past" label.
- "Due soon" means within 30 days. Unclear dates show the words from the paper and cannot be added to a calendar.

**Read aloud**
- Listen reads titles and explanations, not the quotes from the document.
- Pause starts the current sentence again when you resume, because browser pause is unreliable on Android.
- Pidgin is read with an English voice, Nigerian if the device has one.

**Registry guide**
- Guide links on `/check` open in a new tab, because the result is only in memory and leaving the page would lose it.
- "See the guide" on a checklist item opens the state named in the property details, or the list of states if none is found.

**Comparing documents**
- "One document" still offers only the two original types. Survey plan and power of attorney are for comparing only. To offer them there too, set `single: true` in [src/lib/docTypes.ts](src/lib/docTypes.ts).
- Completely empty extra slots are ignored. A half-filled slot must be finished or removed.
- Two files count as the same when their size and kind are equal.
- The per-document progress is an estimate based on time, because the API answers once for all documents.

**Overall risk level**
- The banner sits directly under the page heading and replaces the earlier "hard to read", "mismatches found" and "no mismatches" notices, so the page does not say the same thing twice.
- The missing duration of a sale does not count as an empty field, because a sale has none.
- When a paper could not be fully read, the number of high-risk issues still shows.
- When comparing, the counts include mismatches and the flags of every document. Pressing a count goes to a mismatch first, then to a flag, opening that document's tab if needed.

**Installable app**
- "Install app" is in the landing page footer. If the user says no, nothing is stored and nothing is asked again; the button returns when the browser offers it again.
- On iPhone and iPad the button shows only in Safari.
- In the installed app, which has no address bar, the logo on `/check` links home when there is no file or result to lose.
- With a file or a result on the page, the update toast adds "Refreshing clears what is on this page."

## TODO: registry details to verify

Nothing here was looked up or guessed. Every item below is empty or marked "Last checked: not yet verified" on the page until you fill it in, in [src/content/registryGuides.ts](src/content/registryGuides.ts).

After confirming something, set `needsVerification: false` and `lastChecked: 'YYYY-MM-DD'` on it.

**Office details** (all `null` now). `land-search` is the state land registry; `survey-plan` is the surveyor-general's office.

| Field | Cross River `land-search` | Cross River `survey-plan` | Lagos `land-search` | Lagos `survey-plan` |
| --- | --- | --- | --- | --- |
| Office `name` (a general name now; check the official one) | [ ] | [ ] | [ ] | [ ] |
| `address` | [ ] | [ ] | [ ] | [ ] |
| `phone` | [ ] | [ ] | [ ] | [ ] |
| `website` | [ ] | [ ] | [ ] | [ ] |
| `hours` | [ ] | [ ] | [ ] | [ ] |
| `fees` | [ ] | [ ] | [ ] | [ ] |

**Steps** (general advice, the same for both states now). Check that each one is right for the state, and add anything that only applies there.

| Section | Cross River | Lagos |
| --- | --- | --- |
| `land-search`: where to do an official land search | [ ] | [ ] |
| `survey-plan`: how to confirm a survey plan | [ ] | [ ] |
| `governors-consent`: governor's consent | [ ] | [ ] |
| `documents`: documents to bring | [ ] | [ ] |
| `what-to-ask`: what to ask for | [ ] | [ ] |
| `red-flags`: red flags to walk away from | [ ] | [ ] |

To add a state, add an entry to the `REGISTRY_GUIDES` list in the same file. The list, search and page are built from it.

## Project structure

```
src/
  api/          client.ts (Zod validation + error mapping), schemas.ts (the contract),
                errors.ts, transport.ts, xhrTransport.ts (live, XHR for upload progress),
                mock/ (mockTransport.ts, fixtures.ts, compareFixtures.ts, messages.ts, scenarios.ts)
  content/      registryGuides.ts (all registry guide text and office details)
  pdf/          summaryDoc.ts (what goes in the summary), buildPdf.ts (jsPDF, loaded on demand), PrintSummary
  speech/       engine.ts (Web Speech API), SpeechProvider, SpeechPlayer, ListenButton, SpeakableText
  pwa/          install.ts (install prompt), serviceWorker.ts (register, update), useAppUpdate.ts (update toast)
  sw.ts         the service worker (checked with tsconfig.sw.json)
  state/        flow.ts and compareFlow.ts (useReducer state machines), useRequestRunner.ts (request, abort,
                timeout; shared by both), useAnalysisRunner, useCompareFlow, useResultLanguage
  screens/      UploadScreen, ProcessingScreen, ErrorScreen, NotFoundScreen, CompareUploadScreen,
                CompareProcessingScreen; lazy-loaded: ResultsScreen, CompareResultsScreen, RegistryGuideScreen
  components/   Button, Dialog (native <dialog>), Toast, Notice, Header, LanguageToggle, DocTypePicker,
                Dropzone, FileThumb, FlagCard, SeverityChip, Skeleton, DisclaimerBar, PrivacyPopover,
                RiskBanner, Popover, InstallButton, MessagePanel, LawyerSummaryDialog, KeyDatesCard, ComparisonCard, Checklist, Tabs, ...
  lib/          i18n (all UI copy, EN + Pidgin), files (validation, PDF page count),
                imageCompress (Web Worker + idle fallback), copySummary, clipboard, results, devFlags,
                docTypes (the one list of document types), routes, ics (calendar files), keyDates,
                riskRules (the numbers and ids), risk (the logic), scroll, messageLinks, guideLinks, i18nFeatures (copy for the newer features)
```

The flow is `idle → ready → uploading → processing → success | error`, all in one reducer ([src/state/flow.ts](src/state/flow.ts)). The reducer also guards against double submission: `SUBMIT` is accepted only in `ready`, and every request carries a token, so a response from a cancelled or older request is ignored.

## Privacy and security

- The file and the result exist only in JS memory. Nothing goes into localStorage, sessionStorage or IndexedDB. Only two UI preferences are stored: the chosen language (`readam.lang`) and whether the intro was seen (`readam.introSeen`).
- The service worker keeps only the app's own files. See "What is deliberately not cached".
- Drafted messages, lawyer notes and the name typed for the PDF are discarded when the panel closes. The PDF and the calendar file are made in the browser and never uploaded. The notes and name are never sent anywhere.
- Reading aloud uses the browser's own voices. Some browsers (e.g. Chrome with its "Google" voices) send the text to their own speech service.
- Object URLs for thumbnails are revoked on remove, reset and unmount.
- All API text is rendered as plain React text. There is no `dangerouslySetInnerHTML`.
- No analytics, no third-party scripts, and no external requests. Inter is self-hosted through Fontsource.
- The production build ships a strict CSP (`script-src 'self'`, `connect-src 'self' <api origin>`, `object-src 'none'`).

## Design system

Tokens live in [tailwind.config.ts](tailwind.config.ts) and **replace** Tailwind's default palette, so blue, purple and gradient utilities do not exist. Gradients, blur and drop-shadow core plugins are disabled. The only shadow is `shadow-bar`, on the sticky disclaimer. Type sizes are 12/14/16/20/24/32 at weights 400/500/600. Radius is 12 on cards and 8 on buttons and inputs.

## Verification done

Checked in headless Chrome with Playwright, against the dev server (mock mode), the production build, and a live build (`VITE_USE_MOCK=false`) talking to a small fake backend:

- **Risk level: 178 checks.** 43 on the rules and wording, and 135 in the browser: the four levels for a tenancy, a sale and a comparison in both languages, counts, popover, copied text, PDF, read aloud, 200% text.
- **PWA: 44 checks** on a live production build: offline reload of every route, cache contents, updates, the install button, and Chrome's own installability check.
- **Lighthouse 11** on `/`, `/check` and `/registry-guide/lagos`: PWA 100, accessibility 100, best practices 100, performance 90 to 96.
- **The six earlier features: 131 checks.** Every state of messages, PDF, print, key dates, read aloud, registry guide and compare, including each new mock scenario.
- **Single-document flow: 84 checks.** Every earlier scenario, file errors, cancel, retry, language switch, copy, intro, 404, plus keyboard-only runs of the single and compare flows.
- **Layout:** no sideways scrolling and no button under 44 px on every screen at 360, 390, 768 and 1440 px.
- **axe-core:** no violations on the new screens, panels and results.
- **Production build:** no console or CSP errors, and no requests to other sites. PDF, read aloud, calendar, message and compare all work.
- **Storage:** only `readam.lang` and `readam.introSeen`. Nothing in sessionStorage, IndexedDB or cookies, and only app files in the caches.
- **Bundle:** 102 KB gzipped initial JS (budget 200 KB). The PDF code (130 KB), speech, results, guide and mock are separate files loaded when needed.

Read aloud was tested with a simulated voice, because headless Chrome has none.

## Known limitations

- **Camera denied** is detected through the Permissions API (Chrome, Edge, Safari). Firefox does not expose camera permission state, so there the native picker handles it.
- **HEIC** thumbnails only render in Safari; other browsers show a file icon. The file is still accepted and sent as is.
- **PDF page count** is a lightweight byte scan, not a full parser (limit: 10 pages). It reads the page count the PDF declares in its newest revision, so edited or re-saved PDFs are not over-counted. If it cannot tell (e.g. compressed object streams), the file is allowed and the server's `FILE_TOO_LARGE` "pages" response covers it.
- **Toast close button:** the "Dismiss notification" label is always English. The toast messages themselves are translated.
- **Not yet verified:** installing on a real iPhone or Android phone, the Vercel deployment, real phones in general, a real camera capture, real voices, the phone share sheet, and opening WhatsApp, SMS or email apps with the drafted text.
- **PDF tone marks:** ₦ and dotted letters (ẹ, ọ, ṣ) print correctly. A letter with both a dot and a tone mark (e.g. ọ́) prints both, but the tone mark sits slightly to the right.
- **Pidgin copy** was written for this build and should be reviewed by a native speaker before launch. This includes the mock messages and the registry guide.
