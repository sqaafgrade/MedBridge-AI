# Security Architecture & OWASP Compliance — MedBridge AI

## 1. Zero-Trust AI Key Custody
* `GEMINI_API_KEY` is consumed exclusively server-side in `server/aiService.ts`.
* `.env` is gitignored; `.env.example` documents safe placeholders.
* Zero private secrets exist in client-side `src/` bundles.

## 2. Express 5 Perimeter Hardening (`server/middleware.ts`)
* **Helmet CSP:** Restricts `defaultSrc`, `scriptSrc`, `objectSrc: ['none']`, and `referrerPolicy: 'strict-origin-when-cross-origin'`.
* **Dynamic CORS Allowlist:** Validates origin against local dev, Firebase hosting, and Render patterns.
* **Payload Cap:** `express.json({ limit: '15kb' })` prevents oversized buffer exhaustion.
* **Rate Limiting:** `express-rate-limit` caps `POST /api/supply-insights` at **30 requests/minute/IP**.

## 3. Input Validation, Prompt Injection & CWE-209 Defense
* `server/validators.ts` enforces strict type guards (`isFiniteNumber`, bounded stock `0..1_000_000`, runway `0..9999`, ID length `1..40`, language allowlist `en|es|ar|hi`).
* Control characters (`0x00`–`0x1F`) are stripped safely via dynamic `RegExp` in `sanitizeText()`, capping inquiry strings at 400 characters.
* Structured regex JSON extraction (`/\{[\s\S]*\}/`) validates model output before parsing.
* `cwe209ErrorHandler` returns generic `{ error: 'Internal Server Error' }` (HTTP 500) without exposing stack traces.

## 4. Database Access Control (`firestore.rules`)
Per-user path scoping (`/users/{userId}/{document=**}`) with authenticated `request.auth.uid == userId` checks and default deny (`allow read, write: if false`).
