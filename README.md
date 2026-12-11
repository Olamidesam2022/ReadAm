# ReadAm (frontend)

> Read am before you sign am.

ReadAm helps people in Nigeria understand informal property papers (tenancy agreements, receipts of sale, deeds) before they sign or pay. The user uploads a photo or PDF and gets a plain-language summary, risk flags, and a "verify before you pay" checklist, in English or Nigerian Pidgin.

This repository is the **frontend only**. It runs fully on a mock API by default. Switching to the real backend is a single environment variable.

## Routes

| Path | Screen |
| --- | --- |
| `/` | Landing page (`src/screens/LandingScreen.tsx`) |
| `/check` | The document checker (upload, processing, results) |
| anything else | 404 |

Your host must serve `index.html` for `/check` (SPA fallback). `npm run dev` and `npm run preview` already do this.

## Run it

Requires Node 18+ (developed on Node 24).

```bash
npm install
npm run dev        # http://localhost:5173, mock API
npm run build      # typecheck + production build into dist/
npm run preview    # serve the production build
npm run typecheck  # strict TypeScript only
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
| `CLEAN` | Clean tenancy with low flags only. Shows the green "No major red flags found" note. |
| `PARTIAL` | Poorly read paper: 4 fields "Not found in document", low-confidence hints, and the "Some details were hard to read" banner. |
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
| `OFFLINE` | Forces the offline banner, and Analyse is disabled. (Real offline detection also works: DevTools, Network, Offline.) |

Other development flags, which can be combined, e.g. `?mock=TIMEOUT&timescale=0.05`:

- `?timescale=0.05` speeds up every timer (stages, slow notice, timeout, mock delays) by the given factor. Useful for testing timing states quickly.
- `?intro=1` always shows the "How ReadAm works" modal.

States that need no flag:

- **Upload validation:** pick a `.txt` file (wrong format), a 0-byte or non-PDF `.pdf` (corrupt), a PDF with more than 10 pages, a file over 50 MB, or an image under 600 px on the long edge (too small).
- **Inline errors:** press Analyse with nothing chosen to see both inline errors.
- **Pidgin:** use the language toggle at any time.
- **404:** visit any path other than `/` or `/check`, e.g. `/foo`.

## API contract

The mock and the real backend go through the **same** client code: transports return raw `{ status, body, retryAfter }` and `src/api/client.ts` validates with Zod and maps errors. The schemas in [src/api/schemas.ts](src/api/schemas.ts) are the source of truth.

### `POST /api/analyze` (multipart: `file`, `docType` = `tenancy`|`sale`, `lang` = `en`|`pcm`)

```jsonc
{
  "requestId": "string",
  "docType": "tenancy" | "sale",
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
  "disclaimer": "string"
}
```

### `POST /api/explain` (JSON `{ requestId, lang }`)

```jsonc
{ "summary": "string", "flags": [{ "id", "title", "explanation", "whyItMatters"? }], "checklist": [{ "id", "text" }] }
```

Only the explanation text is replaced. Fields, severities and quotes stay from `/api/analyze`, and the file is not uploaded again.

### Errors: `{ "error": { "code", "message", "retryable" } }`

| Code (status) | UI |
| --- | --- |
| `BAD_FILE_TYPE` (415) | Dropzone error: unsupported format |
| `FILE_TOO_LARGE` (413) | Dropzone error: too large, or too many pages if `message` contains "page" |
| `UNREADABLE_IMAGE` (422) | "Too blurry to read" screen |
| `WRONG_DOC_TYPE` (422) | Wrong document type screen |
| `RATE_LIMITED` (429) | Rate-limited screen, honouring `Retry-After` (seconds or HTTP date) |
| `MODEL_FAILURE` (502), `INTERNAL_ERROR`, any other 5xx or unknown code | Server error screen |
| `REQUEST_EXPIRED` (410) | Expired screen |
| Unknown code | Falls back on HTTP status: 410, 413, 415, 429, else server error |
| No response / offline | "Connection lost" screen plus the offline banner |
| 2xx that fails its schema | Server error screen |
| No response within 60 s of processing | Timeout screen |

### Contract decisions for the backend developer

1. **`whyItMatters` (optional string on each flag)** is an addition. The spec asks for an expandable "Why this matters" on each flag, but the contract has no field for it. If it is missing, the section is hidden.
2. **`fields` keys** are `parties`, `property`, `amount`, `duration`, `keyDates`. For a `sale`, `duration` is not shown.
3. **`signatures`** is `{ firstParty, secondParty, witness }`, each `true`, `false` or `null` (unclear). First party means landlord or seller; second party means tenant or buyer.
4. **Too many pages** uses `FILE_TOO_LARGE` (as specified). The client tells it apart from "too large" by the word "page" in `message`. A dedicated code would be more robust.
5. **CORS:** the API must send `Access-Control-Expose-Headers: Retry-After`, or the browser hides that header.
6. The frontend compresses JPEG/PNG to JPEG (max 2000 px long edge, quality 0.85, about 2 MB), so `file` may arrive as `name.jpg` even when a PNG was picked. HEIC and PDF are sent unchanged.
7. **Upload size:** files up to **50 MB** are sent (mainly scanned PDFs; photos are compressed to about 2 MB first). The API and any proxy in front of it must accept request bodies of at least 50 MB (e.g. nginx `client_max_body_size 55m`); many servers reject large requests by default.

## Project structure

```
src/
  api/          client.ts (Zod validation + error mapping), schemas.ts (the contract),
                errors.ts, transport.ts, xhrTransport.ts (live, XHR for upload progress),
                mock/ (mockTransport.ts, fixtures.ts with EN + Pidgin text, scenarios.ts)
  state/        flow.ts (useReducer state machine), useAnalysisRunner.ts (request, abort, timeout)
  screens/      UploadScreen, ProcessingScreen, ResultsScreen (lazy-loaded), ErrorScreen, NotFoundScreen
  components/   Button, Dialog (native <dialog>), Toast, Notice, Header, LanguageToggle, DocTypePicker,
                Dropzone, FileThumb, FlagCard, SeverityChip, Skeleton, DisclaimerBar, PrivacyPopover, ...
  lib/          i18n (all UI copy, EN + Pidgin), files (validation, PDF page count),
                imageCompress (Web Worker + idle fallback), copySummary, clipboard, results, devFlags
```

The flow is `idle → ready → uploading → processing → success | error`, all in one reducer ([src/state/flow.ts](src/state/flow.ts)). The reducer also guards against double submission: `SUBMIT` is accepted only in `ready`, and every request carries a token, so a response from a cancelled or older request is ignored.

## Privacy and security

- The file and the result exist only in JS memory. Nothing goes into localStorage, sessionStorage or IndexedDB. Only two UI preferences are stored: the chosen language (`readam.lang`) and whether the intro was seen (`readam.introSeen`).
- Object URLs for thumbnails are revoked on remove, reset and unmount.
- All API text is rendered as plain React text. There is no `dangerouslySetInnerHTML`.
- No analytics, no third-party scripts, and no external requests. Inter is self-hosted through Fontsource.
- The production build ships a strict CSP (`script-src 'self'`, `connect-src 'self' <api origin>`, `object-src 'none'`).

## Design system

Tokens live in [tailwind.config.ts](tailwind.config.ts) and **replace** Tailwind's default palette, so blue, purple and gradient utilities do not exist. Gradients, blur and drop-shadow core plugins are disabled. The only shadow is `shadow-bar`, on the sticky disclaimer. Type sizes are 12/14/16/20/24/32 at weights 400/500/600. Radius is 12 on cards and 8 on buttons and inputs.

## Verification done

Checked against the dev server (mock mode) and the production build, in headless Chrome:

- **End-to-end script (Playwright, 74/74 checks passed).** It covers every dropzone error, both inline errors at once, the privacy popover, camera-denied fallback, upload progress, the three stages, the slow notice, the timeout plus Retry/Cancel, cancel confirmation (keep waiting / cancel, file kept), every error scenario, the retry path, server-side file errors, results (sorting, truncation, missing quote, "Why this matters", checklist ticks), copy success/failure, the language switch (skeletons, Pidgin text, cached switch back, explain failure, expired), offline banner and disabled Analyse, 404, the disclaimer toggle, the intro modal, a keyboard-only happy path, and no horizontal overflow at 360/390/768/1440 px. It also confirmed the result heading (or error heading) receives focus, and that browser storage holds no file or result data.
- **Lighthouse mobile** on the production build: Performance 97, Accessibility 100, Best Practices 100.
- **axe-core:** no violations on the upload (with errors), processing, results (EN and Pidgin), partial and error screens.
- **Bundle:** about 80 KB gzipped initial JS (budget 200 KB). The results screen, mock and compression are separate chunks.
- **CSS scan:** no blue, purple, gradient or blur in the built CSS.

## Known limitations

- **Camera denied** is detected through the Permissions API (Chrome, Edge, Safari). Firefox does not expose camera permission state, so there the native picker handles it.
- **HEIC** thumbnails only render in Safari; other browsers show a file icon. The file is still accepted and sent as is.
- **PDF page count** is a lightweight byte scan, not a full parser (limit: 10 pages). It reads the page count the PDF declares in its newest revision, so edited or re-saved PDFs are not over-counted. If it cannot tell (e.g. compressed object streams), the file is allowed and the server's `FILE_TOO_LARGE` "pages" response covers it.
- **Toast close button:** the "Dismiss notification" label is always English. The toast messages themselves are translated.
- **Not yet verified:** real phones, a real camera capture, or 200% browser zoom specifically (the 390 px and 768 px checks cover the equivalent CSS widths).
- **Pidgin copy** was written for this build and should be reviewed by a native speaker before launch.
# ReadAm
