# DatePe Profile Photo Analyzer

Upload one profile photo (or up to three) and get: a **verdict**, a **likeability rating out of 10**, **why** it got that score, and **how to improve it**. With 3 photos it also ranks them best first and explains the order.

Stack: React 19 + TypeScript + Vite (client), Express + TypeScript (server), `sharp` for pixel measurements, Gemini vision for observations, `zod` for validation, `vitest` for tests. No database or login (not needed for the brief).

## Run it

```powershell
npm install
copy server\.env.example server\.env   # then paste your GEMINI_API_KEY (free: https://aistudio.google.com/apikey)
npm run dev                            # client http://localhost:5173, API http://localhost:4000
npm test                               # 34 tests: scoring rules, guard, image measurements, API
npm run typecheck
```

UI-only work without a key: set `VISION_PROVIDER=mock` in `server/.env`. The app then shows a visible "Demo mode" banner, because no AI looks at the photo.

## Architecture

```
Browser ──multipart──▶ POST /api/analyze
                         1. validate (type, size, real image decode, max 3)
                         2. sharp measurements: size, aspect, sharpness, exposure
                         3. downsize + strip EXIF/GPS ──▶ Gemini (temperature 0, JSON schema)
                            returns OBSERVATIONS only (enums + flags), never a score
                         4. zod-validate the answer (1 retry)
                         5. rules engine: observations + measurements ──▶ points, caps, verdict
                         6. improvement engine: re-score with each fix applied ──▶ "+gain"
                         7. (3 photos) compare + rank with reasons from factor differences
```

Key idea: **the AI describes, our rules decide.** Every number in the report can be traced to a table in `server/src/services/scoring/rubric.ts`.

## Scoring (rubric v1.0.0)

Eight factors, weights are points out of 10 and sum to 10: face visibility 2.0, expression and eye contact 1.4, lighting 1.2, sharpness and resolution 1.2, framing 1.2, authenticity 1.2, personality and context 1.0, background 0.8.

- Each factor gets a 0..1 value from lookup tables. Credit is `value^1.5`, so several mediocre factors cannot hide behind one perfect one. Perfect still earns full points, so lost points always add up to `10 − score`.
- Hard caps limit the maximum score for problems good lighting cannot fix: no face (3), sunglasses or mask (5), group photo (5), under 400px (5), screenshot (4), AI look (4), unsafe content (2) and so on.
- Verdict: `>= 7` suitable, `5 to 7` needs work, `< 5` not suitable, any blocking safety flag means do not use.

## How the AI output is checked, corrected and combined

| Mechanism | Where |
|---|---|
| AI can only answer with a fixed schema (no score, no looks fields) | `vision/schema.ts` |
| Output validated with zod; one retry; otherwise a clear error | `analyzePhoto.ts` |
| Sharpness: AI says "sharp" but measured edge detail is very low, so we lower it (and the reverse), and tell the user | `scoring/score.ts` |
| Lighting: AI judgement blended 60/40 with a histogram measure; big disagreement is reported | `scoring/score.ts` |
| Face count 0 beats a contradicting "clear face" | `scoring/score.ts` |
| Model unsure, so subjective factors are pulled toward 0.5 | `rubric.ts shrinkToward` |
| Free-text "evidence" is dropped if it mentions looks, age, gender, race, or tries to give instructions or a score | `scoring/guard.ts` |
| Text inside the photo cannot change the score (score is computed by rules) | design |

## Fairness

Nothing measures attractiveness, age, gender, race, skin tone or body; the schema has no field for them. Exposure is judged by clipping, not by how bright a face is, so a well exposed photo of a darker-skinned person is not penalised (there is a test for it). No face recognition. Photos stay in memory, EXIF/GPS is stripped before the AI call.

## Known limits (say these in the write-up)

- "Recent" cannot be judged from one photo; authenticity only catches filters, AI look, screenshots and overlays.
- Weights are informed judgement, not a trained model. Calibrate by running a set of real photos and checking the order matches human opinion.
- HEIC is not supported (the UI tells the user how to export JPG).
- Rate limit is in-memory, per process.

## Call prep: easy live changes

- Change a weight: `FACTORS` in `rubric.ts` (keep the sum at 10, a test checks it).
- Change how strict a value is: the lookup tables in `rubric.ts`, or `creditFor`.
- Add a hard rule: `CAP_DEFS` and `computeCaps` in `score.ts`.
- Add a tip: one entry in `ADVICE` in `improvements.ts`.
- Change verdict thresholds: `verdict` line at the end of `scoreCore`.
