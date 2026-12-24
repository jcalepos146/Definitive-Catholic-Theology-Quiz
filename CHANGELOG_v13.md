# V13 — Refined theological profile

## Assessment and scoring
- Preserves all 140 source entries (105 active), 103 school codes, nine families and 12 doctrine axes. No proposition, doctrinal coordinate, individual school weight, or figure mapping has changed.
- Reserves the twelve direct anchor questions before sampling; guarantees at least two questions from each category in all normal depths, uses Fisher–Yates shuffling and distributes remaining slots by weighted target deficit.
- Requires four distinct evidence-bearing questions and two supporting answers for a family headline. No unsupported family or non-Catholic fallback is promoted to a primary Catholic match. Shows a close-result notice when the runner-up is within three alignment points.
- Shows settled, unsure, skipped and measured-axis counts. Missing measurements are explicitly unmeasured, not neutral. Category matches use weighted opportunity-normalized alignment rather than unnormalized raw points.
- Clarifies that scores are comparative heuristics, not probabilities, membership or judgments of orthodoxy.

## Usability and design
- Refined the existing scholastic palette and layout, with a version marker, responsive profile/portrait arrangement, and compact mobile depth cards.
- Restored a collapsible accessible navigator, native radio inputs, keyboard focus, flagging, jump-to-unanswered, and accessible progress and conviction states.
- Partial profiles render safely, and users can return from results to revise answers. Full selected answers appear in the review.
- Validate saved responses and conviction values; keep stable IDs including retired questions for legacy progress. Save flags and question position locally.
- Repaired challenge sharing. New links carry response data in a URL fragment; old query links remain readable. Compare by question ID, not array position, and refuse malformed response sets.
- Added a test suite and independent PR checks. Existing deploy workflow and assets are unchanged.

## Image handling
- Nine existing archive entries have unresolved attribution/licence records in PORTRAIT_CREDITS.md. The V13 renderer does not display these photographs, retaining the fallback artwork and names. The archive is unchanged pending owner rights review.
- Share images include only public-domain or CC0 headline photographs, while the site retains the existing visible image credits.

## Validation
- Run `node --test tests/v13.test.cjs` for dependency-free data, sampling, scoring, legacy challenge, and save/resume regressions.
- Run `node tests/browser-smoke.cjs` with Playwright Core and Chrome to test the actual interactive page at desktop and mobile widths. The browser test blocks external requests.
