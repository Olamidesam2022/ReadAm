# ReadAm API

Backend for **ReadAm** ("Read am before you sign am"). It takes a photo or PDF of a tenancy agreement or a receipt of sale, and returns a plain-language summary, risk flags and a "verify before you pay" checklist, in English or Nigerian Pidgin.

The design follows the PRD: **AI extracts, rules decide, AI explains.**

1. **Validate**: real type by magic bytes, size, page count.
2. **Normalise**: HEIC and PDF pages become JPEG, with EXIF rotation applied and the long edge capped at 2000 px.
3. **Extract**: one model call reads the pages into structured fields with confidences. The output is checked with Zod.
4. **Evaluate**: a deterministic rule engine (`src/rules/`) decides which flags fire. No model is involved.
5. **Explain**: one model call writes the summary and the flag explanations. Its output is post-validated: the same flags, the same checklist, no "illegal" or "invalid", every explanation ends with a question, and Pidgin output must really be in Pidgin. If that fails twice, static copy is used instead: Pidgin when Pidgin was asked for (tenancy and sale), else English.

No database, no file storage, no auth. Uploads exist only in memory and are dropped once extraction ends. Extracted fields and fired flags are cached in memory for 10 minutes to serve the language toggle.

## Quick start

Requires **Node 22.13+**. Several required packages need Node 22 (see [Deviations](#deviations-from-the-prd)).

```bash
npm install
cp .env.example .env        # then set MODEL_API_KEY (Meta), or MODEL_PROVIDER=gemini and GEMINI_API_KEY
npm run dev                 # http://localhost:8080
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Start with reload (tsx) |
| `npm run build` / `npm start` | Compile to `dist/` / run the compiled server |
| `npm test` | Run all tests (no API key or network needed) |
| `npm run typecheck` | Type-check source, tests and scripts |
| `npm run fixtures` | Regenerate `fixtures/` from the code |

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `MODEL_PROVIDER` | `meta` | `meta` (Meta Model API, muse-spark) or `gemini` |
| `MODEL_API_KEY` | (required for meta) | Meta Model API key from dev.meta.ai. Server only, never logged or returned. Without the key for the chosen provider the server still starts (so the host's port check passes), logs an error, and every analysis returns `MODEL_FAILURE`. |
| `GEMINI_API_KEY` | (required for gemini) | Gemini access. Server only, never logged or returned. |
| `MODEL_ID` | `muse-spark-1.3` / `gemini-3.8-flash` | Model id, so it can change without a code edit. The default depends on the provider. |
| `MODEL_REASONING_EFFORT` | `low` | Meta only: `minimal`, `low`, `medium`, `high`, `xhigh` or `max`. Higher is slower and can exceed `MODEL_TIMEOUT_MS`. |
| `MODEL_THINKING_LEVEL` | `LOW` | Gemini only: `LOW`, `MEDIUM` or `HIGH` (`MINIMAL` is rejected by gemini-3.8-flash). |
| `FRONTEND_ORIGIN` | `http://localhost:5173` | The only allowed CORS origin (comma-separate for more than one) |
| `PORT` | `8080` | Server port. The server binds `0.0.0.0:$PORT`; Render sets `PORT` itself. |
| `RATE_LIMIT_PER_HOUR` | `10` | Requests per IP per hour on `/api/analyze` |
| `EXPLAIN_RATE_LIMIT_PER_HOUR` | `60` | Requests per IP per hour on `/api/explain` |
| `COMPARE_RATE_LIMIT_PER_HOUR` | `5` | Requests per IP per hour on `/api/compare` (each one runs up to 4 extractions) |
| `MESSAGE_RATE_LIMIT_PER_HOUR` | `30` | Requests per IP per hour on `/api/message` |
| `RESULT_TTL_SECONDS` | `600` | How long results are kept for `/api/explain` and `/api/message` |
| `RESULT_CACHE_MAX` | `500` | Cache cap. The oldest entry is evicted first. |
| `MODEL_TIMEOUT_MS` | `25000` | Timeout per model call (the call is aborted) |
| `REQUEST_TIMEOUT_MS` | `45000` | Timeout for the whole request. A retry happens only if the budget allows. |
| `COMPARE_TIMEOUT_MS` | `100000` | Timeout for a whole `/api/compare` request. The client waits 120 s after the upload. |
| `TRUST_PROXY` | `1` | Express `trust proxy`. `1` behind Render or Railway, `false` if clients connect directly. |
| `BLUR_THRESHOLD` | `0` (off) | Optional variance-of-Laplacian blur pre-check for photos. Tune it on real photos before turning it on. |
| `LOG_LEVEL` | `info` | pino log level |

## Endpoints

The response shapes are the contract in PRD section 7. They are defined in [src/schemas/contract.ts](src/schemas/contract.ts) and pinned by the fixtures.

### `GET /health`

Returns `{ "status": "ok" }`.

### `POST /api/analyze`

Multipart form fields: `file`, `docType` (`tenancy` | `sale`), `lang` (`en` | `pcm`).

Validation runs in this order and stops at the first failure:

1. Rate limit (429)
2. File present and non-empty (415)
3. Real type by magic bytes: JPEG, PNG, PDF, HEIC or HEIF (415)
4. Size ≤ 10 MB (413). Multer accepts up to 12 MB so the type check can run first.
5. PDF ≤ 4 pages (413)
6. `docType` and `lang` enums (400)

```bash
curl -F file=@lease.jpg -F docType=tenancy -F lang=en http://localhost:8080/api/analyze
```

Returns `requestId, docType, lang, readQuality, fields, summary, flags[], checklist[], keyDates[]?, disclaimer`. See [fixtures/flagged-tenancy.json](fixtures/flagged-tenancy.json).

`keyDates` is `[{ id, label, type, date, rawText, confidence }]`: `type` is `rent_due`, `tenancy_end`, `notice_deadline`, `payment_due`, `document_date` or `other`; `date` is `YYYY-MM-DD` or `null` when the date cannot be worked out (the server also nulls any date that is not a real calendar date); `label` is in the response language. It is `[]` when the document has no dates, and left out when the model did not report dates, which hides the card.

### `POST /api/explain`

JSON `{ "requestId": "...", "lang": "pcm" }`. Re-runs only the explain step on the cached result. Returns 410 `REQUEST_EXPIRED` once the result is gone, and 400 for a malformed body.

- For a `requestId` from `/api/analyze`: `requestId, lang, summary, flags[], checklist[]`, plus `keyDates: [{ id, label }]` with translated labels when the result had key dates.
- For a `requestId` from `/api/compare`: `requestId, lang, summary, checklist[], comparisons: [{ id, title, explanation }], documents: [{ index, flags: [{ id, title, explanation }] }]`, plus `flags[]`, the same flags as one flat list.

```bash
curl -H 'Content-Type: application/json' -d '{"requestId":"<id>","lang":"pcm"}' http://localhost:8080/api/explain
```

### `POST /api/compare`

Multipart: repeated `files` and `docTypes` parts in the same order (the `files[]` and `docTypes[]` spellings also work), plus `lang`. `docTypes` are `tenancy`, `sale`, `survey_plan` and `authority_letter` (power of attorney or family letter); the same type can be sent twice. `survey_plan` and `authority_letter` are only accepted here, not by `/api/analyze`.

Validation runs in this order: rate limit (429), more than 4 files (413 `TOO_MANY_FILES`), over 25 MB in total (413 `TOTAL_SIZE_EXCEEDED`), then fewer than 2 files, a type for every file and the `lang` enum (400). Each file then goes through the same checks, normalisation and extraction as `/api/analyze`, in parallel.

```bash
curl -F files=@receipt.jpg -F docTypes=sale -F files=@plan.pdf -F docTypes=survey_plan -F lang=en http://localhost:8080/api/compare
```

Returns `requestId, lang, documents[], comparisons[], summary, checklist[], disclaimer`.

- **One unreadable document does not fail the request.** It gets `error: { code, message }`, `fields: null`, `flags: []` and `readQuality: poor`. Only if every document fails on our side (model error or timeout) does the request fail with 502.
- **Flag ids** are prefixed with the document's position, from 0: `d0:S-SIG-SELLER`. They are unique across the response.
- **`comparisons`** come from a deterministic comparison engine ([src/rules/compare.ts](src/rules/compare.ts)), never from the model: names (titles and role words ignored; a person never matches a company), location, plot size (square metres, hectares, acres, feet, within 5%), price and rent. A detail is compared when at least two documents' types hold it. `unverifiable` means it is missing or unreadable in a document, or written in forms that cannot be compared (one plot against square metres); it is never reported as a match. `severity` is the detail's severity for a mismatch and `low` otherwise.
- The checklist starts with items for mismatched details, then items for the documents' flags, and ends with the state land registry line.

### `POST /api/message`

JSON `{ requestId, flagIds[], recipient, channel, tone, lang }`: `recipient` is `landlord`, `seller`, `agent` or `other`; `channel` is `whatsapp`, `sms` or `email`; `tone` is `polite` or `firm`. Accepts a `requestId` from `/api/analyze` or `/api/compare`; for a comparison, comparison ids such as `cmp-plot-size` work as well as flag ids.

Returns `{ subject, body }`. `subject` is set only for email. The draft is checked before it is returned: no "illegal", "invalid" or similar wording, nothing that suggests fraud, no phone numbers or email addresses, and SMS bodies under 480 characters. The user's own name (tenant or buyer) is never sent to the model. Errors: 400 for a malformed body, empty `flagIds` or an id not in that result, 410 `REQUEST_EXPIRED`, 502 `MODEL_FAILURE` after two failed drafts (there is no static fallback for messages).

[postman_collection.json](postman_collection.json) covers analyze and explain. The analyze requests save `requestId` for the explain requests.

[openapi.json](openapi.json) (OpenAPI 3.1, regenerate with `npm run openapi`) has the request and response schemas and an example for every response. Import it into Apidog, Postman or Swagger UI.

### Response details the frontend should know

- **`fields`**: every text field is `{ value, confidence }`. A value the model was unsure of (confidence < 0.4) is returned as `null`, with its confidence kept. The rules treat it as missing too, so the summary card and the flags always agree.
- **Signatures**: booleans, as in section 7 (`tenancy`: landlord, tenant, witness; `sale`: seller, buyer, witness). Sale results also include `docKind` (`receipt` | `deed`) and `governorConsentMentioned` (boolean).
- **`flags`**: `severity`, `quote` and `missing` always come from the rule engine, never from the model. A quote is always a substring of the extracted text. `/api/explain` returns the full flag objects, with the same ids and quotes as `/api/analyze`.
- **`lang`** is the language the copy is actually written in. The static fallback has Pidgin copy for every tenancy and sale flag and checklist item, so `pcm` stays `pcm`; a comparison's fallback is English, and then `lang` is `en`.
- **New fields (additive)**: tenancy `fields` also has `advancePayment` (rent demanded upfront, kept apart from `duration`), `landlordNoticePeriod`, `tenantNoticePeriod`, `feesClause`, `paymentClause`, `entryClause`, `terminationClause`, `renewalClause`, `disputeClause`, `restrictionsClause` and `utilitiesClause`. Sale `fields` also has `surveyPlanReference` and `otherCharges`.
- **English flag titles** are always the fixed rule titles from `flagCopy.ts`, so a title always names the issue its id stands for.
- **Checklist**: items linked to fired flags come first, then the standard items for the document type. For land documents (sale, and comparisons that include a sale, survey plan or authority letter) the last item ends with "confirm with your state land registry". Tenancies have no land registry line.
- Every response that has a `requestId` also sends it in the `X-Request-Id` header. All `/api` responses are `Cache-Control: no-store`.

## Errors

Every error has the shape `{ "error": { "code", "message", "retryable", "reason"? }, "requestId"? }`. Messages are in Pidgin when `lang` is `pcm`. `reason` is set for upload errors: the multer code (`LIMIT_FILE_SIZE`, `LIMIT_FILE_COUNT`, `LIMIT_UNEXPECTED_FILE`, `LIMIT_FIELD_VALUE`, `LIMIT_FIELD_COUNT`, `LIMIT_PART_COUNT`, ...) or `MALFORMED_MULTIPART`, each with its own message. On `/api/analyze`, more than one file or a file in the wrong field is `BAD_REQUEST`; on `/api/compare`, more than 4 files is `TOO_MANY_FILES`.

| Code | HTTP | When |
| --- | --- | --- |
| `BAD_FILE_TYPE` | 415 | Missing, empty, unsupported or corrupt file |
| `FILE_TOO_LARGE` | 413 | Over 10 MB, or over 4 PDF pages (with a page-specific message) |
| `TOO_MANY_FILES` | 413 | `/api/compare` only: more than 4 files |
| `TOTAL_SIZE_EXCEEDED` | 413 | `/api/compare` only: over 25 MB in total |
| `UNREADABLE_IMAGE` | 422 | The model reports `readQuality: unreadable`, or the optional blur check fails |
| `WRONG_DOC_TYPE` | 422 | The model reports that the document is not the chosen type |
| `RATE_LIMITED` | 429 | Over the hourly limit. Sends `Retry-After`. |
| `MODEL_FAILURE` | 502 | Model API error, timeout, safety block, empty or invalid output after one retry, or the 45 s request budget was used up |
| `REQUEST_EXPIRED` | 410 | `requestId` is no longer in the cache |
| `INTERNAL_ERROR` | 500 | Any unhandled error |
| `BAD_REQUEST` | 400 | Not in the PRD table: `docType` or `lang` outside their enums, a malformed explain or message body, unknown message flag ids, or compare files without types |
| `NOT_FOUND` | 404 | Not in the PRD table: unknown route |

## Rules and checklists

The full list of flag ids, when each one fires, and its severity is in [prd.md section 9](prd.md#9-rule-engine-flags).

- [src/rules/config.ts](src/rules/config.ts) holds every threshold and phrase list: `minConfidence` 0.4, `minNoticeDaysYearly` 30, the rent discretion phrases, the seller capacity phrases and so on. Tune rules here, not in the rule code.
- [src/rules/tenancy.ts](src/rules/tenancy.ts) (27 rules) and [src/rules/sale.ts](src/rules/sale.ts) (13 rules) hold the PRD section 9 rules plus later additions. [src/rules/surveyPlan.ts](src/rules/surveyPlan.ts) (`V-*`) and [src/rules/authorityLetter.ts](src/rules/authorityLetter.ts) (`A-*`) hold 13 more for the compare-only types.
- **Fallback judgement**: the tenancy extraction also returns `unfairClauses` (clause field + one-line reason). When a clause was read with enough confidence, the model judged it clearly unfair, and none of the rules for that clause fired, the engine raises `T-UNFAIR-<CLAUSE>` (severity medium, the clause as quote). The reason goes to the explain step only, never to the client.
- [src/rules/compare.ts](src/rules/compare.ts) holds the comparison engine and its matchers. Its tolerances (`areaTolerance`, `amountTolerance`, `locationOverlap`) are in the config.
- [src/rules/flagCopy.ts](src/rules/flagCopy.ts) holds the static English (and, for tenancy and sale, Pidgin) title, explanation and question for each flag.
- [src/rules/checklists.ts](src/rules/checklists.ts) holds the static checklists.

Interpretation choices worth a lawyer's review:

- `T-DURATION-MISSING` fires when the length of the tenancy is missing; a missing start date is `T-START-DATE-MISSING`.
- `T-ADVANCE-EXCESSIVE` fires above 12 months of rent upfront (`maxAdvanceDays`). Checked December 2026: the Lagos State Tenancy Law 2011 limits rent demanded from a new tenant to one year; a 2025 replacement bill was still unclear. The copy only says "some states, such as Lagos, set limits".
- `T-FEES-EXCESSIVE` fires when one fee is above 10% of the yearly rent, all fees are above 20%, or there are extra levies.
- `S-SURVEY-PLAN-MISSING` fires only when a title is cited without a survey plan; no title at all is `S-TITLE-NOT-REFERENCED`.
- `T-WITNESS-MISSING` and `S-WITNESS-MISSING` fire if the witness signature or name is missing, or if a witness space is left blank. That last case is how sample D, "one witness missing", is detected.
- `S-PROPERTY-VAGUE` fires if the location, size or boundary is missing, or if the boundary has no measurement, beacon or survey reference.
- `S-PRICE-MISSING` covers a missing price, or a paid amount higher than the total. A paid amount lower than the total is `S-PAYMENT-PARTIAL`, so the same issue never fires twice.
- `S-SELLER-CAPACITY` uses an extra extraction field, `authorityReference` (power of attorney, family resolution and so on), to tell whether authority is referenced.

## Fixtures for the frontend

`fixtures/` is generated by `npm run fixtures` from the same samples, rule engine and schemas the API uses. A test fails if the files drift from the code.

- `flagged-tenancy`, `flagged-sale`, `clean-tenancy`, `partial`: full analyze responses, each with a `.pcm.json` Pidgin variant.
- `explain/<name>[.pcm].json`: matching `/api/explain` responses.
- `errors/<CODE>[.pcm].json`: one per error code, plus `FILE_TOO_LARGE-pages`. `errors/statuses.json` maps each code to its HTTP status.

The Pidgin copy in the fixtures and the Pidgin error messages are written in plain Pidgin, but they have not yet had a native-speaker review (PRD open question).

## Tests

`npm test` runs 270 tests with no API key and no network access:

- **Rule engine**: each rule has a case that fires it and one that does not. PRD samples A to E return exactly their expected flags, and the clean sample returns none. Quotes are substrings of the extracted text.
- **Comparison engine**: the name, location, plot size and amount matchers; match, mismatch and unverifiable (never a guessed match); the compare checklist; key-date checks.
- **Compare and message**: a consistent sale, survey plan and authority letter; mismatches; one unreadable or bad file still answering 200; `files[]` spelling; `TOO_MANY_FILES`, `TOTAL_SIZE_EXCEEDED` and the other errors; explain for a comparison; messages from analyze and compare results, with drafts containing banned wording or phone numbers rejected, and the user's name never sent.
- **API**: every error code; the validation order; PDF page limits; the explain step with the same flag ids in Pidgin; the static fallback when only explain fails; retry once, but not after a safety block; the request timeout; the rate limit with `Retry-After`; CORS; 10 concurrent analyses; and a check that no document text, names or file names appear in the logs.
- **Meta client**: runs against a local stub of the Chat Completions endpoint. The tests check the `developer` prompt, base64 JPEG `image_url` parts, `reasoning_effort` and a strict `json_schema` (every schema is checked against the strict subset). They also check that content filters, refusals, empty replies, non-JSON, truncation, HTTP errors, 504s and timeouts each map to the right failure.
- **Gemini client**: the real `@google/genai` SDK runs against a local stub server. The tests check that the request carries `inlineData` JPEG parts, `systemInstruction`, temperature 0, JSON mode and a `responseSchema`. They also check that blocks, empty replies, non-JSON, truncation, HTTP errors and timeouts each map to the right failure.

Before the demo, still run the five real sample documents against a live key. That is the PRD acceptance test.

## Deploying (Render or Railway)

1. Deploy from the `Dockerfile` (Node 22 slim, runs as a non-root user, health check on `/health`). On Render: runtime Docker, Dockerfile path `apps/api/Dockerfile`, Docker build context `.` (the repo root), and no start command override (the image runs `node dist/server.js`). The server binds `0.0.0.0:$PORT` within about a second; image, PDF and HEIC libraries load in the background after that.
2. Set `MODEL_API_KEY` (or `MODEL_PROVIDER=gemini` and `GEMINI_API_KEY`), `FRONTEND_ORIGIN` (your Vercel URL) and, if needed, `MODEL_ID`.
3. HTTPS is terminated by the host. Keep `TRUST_PROXY=1` so the rate limit sees real client IPs.
4. On free tiers that sleep when idle, the frontend can call `/health` on page load to wake the server.

## Logging and privacy

Logs are structured pino JSON and contain only the request id, document type, language, step timings, outcome, error codes, HTTP method, path and status. Error logs record error names, never error messages, because messages such as JSON parse errors can echo document text. A test enforces this.

## Deviations from the PRD

| PRD | Here | Why |
| --- | --- | --- |
| Claude API, `ANTHROPIC_API_KEY` | Meta Model API (`muse-spark-1.3`) through its OpenAI-compatible Chat Completions endpoint, `MODEL_API_KEY`. Gemini stays available with `MODEL_PROVIDER=gemini`. | Team decision |
| Temperature 0 | Left unset on Meta: Meta tunes Muse Spark for the default and does not document temperature together with `reasoning_effort`. The strict schema, Zod and the deterministic rules keep output stable. | Provider guidance |
| Node 20 | Node 22.13+ | `file-type` 22, `pdf-to-img` 7, `nanoid` 6, `helmet` 9 and `vitest` 5 require Node 22 |
| Errors: 7 codes | Adds `BAD_REQUEST` (400) and `NOT_FOUND` (404) | The PRD asks for a 400 but gives no code for it |
| Extraction schema | Adds `authorityReference` (sale) and `blankWitnessLine` (both) | Needed to decide `S-SELLER-CAPACITY` and "one witness missing". `authorityReference` also appears in the response `fields`. |
| `/api/explain` flags: `id, title, explanation` | Full flag objects (adds `severity`, `quote`, `missing`) | A superset, so the frontend can swap the flags in place |
| Rate limit on analyze only | Also a looser limit on explain (60/hour) | Each explain call costs a model call |
| `/api/explain` for a comparison: `documents[].flags` | Also returns `flags[]`, the same flags as one flat list | The frontend's schema reads a flat `flags` list |
# readama-backend
