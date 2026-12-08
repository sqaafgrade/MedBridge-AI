# Verification and evaluation
## Unit tests
EWMA known sequence; missing vs zero history; stockout with/without receipt; expiry boundary; FEFO order; no demand; donor reserve; late route; cold chain mismatch; capacity; competing receivers; pack rounding; MOQ; budget; scenario reproducibility. Property tests: nonnegative stock, no expired dispatch, no duplicate allocation, conservation across donor/transit/receiver, deterministic tie-break. Compare simple cases against brute-force enumeration to quantify heuristic gap.

## Integration tests
Session verification, unauthorized/cross-tenant access, CSRF, invalid imports, concurrent proposal reservation, duplicate approval/dispatch/receipt, stale revision, cancellation releases stock, transactional rollback, AI invalid JSON/timeout/fallback. Use isolated test DB.

## E2E
Public landing → read-only demo → Google sign-in (test auth adapter only in isolated test environment; real OAuth manual smoke) → risk detail → transfer proposal → separate donor/receiver approvals → dispatch → receive → recomputed dashboard → audit. Verify mobile widths, keyboard navigation, reduced motion, empty/error states and chart fallback. No test auth bypass in deployed build.

## Evidence for judges
Report actual test counts, rolling holdout MAE/WAPE, modeled shortage units avoided, modeled expiry units/value avoided, transfer cost and residual procurement need. Compare no action, procurement-only and redistribution+procurement using same dataset and horizon. Report assumptions, limitations and failures. Never claim real-world lives saved or fabricated accuracy. Suggested performance target: seeded dashboard usable within 2 seconds on warm service; measure rather than assert.
