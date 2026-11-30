---
phase: 5
title: Verify against the artboards
status: pending
---

# Phase 5: Verify against the artboards

1. Merge the groups' `screens-*.json` into `$S/port/screens.json`; run the comparison for every screen on one fresh database with the seed and `DEV_NOW=2026-11-29T18:48:00+07:00`; fix or explain every pair above 0.1%.
2. Walk the flows end to end with Playwright on the local stack: sign in by code, onboarding, recording with Chromium's fake camera (`--use-fake-device-for-media-stream --use-fake-ui-for-media-stream`), feedback states, self-rating on Free, a second journey on Free (opens Pro) and on Pro, rename and delete through the three dots, the takes of a journey, VietQR with and without `DEV_COUNTRY=VN`.
3. `npx vitest run`, `npx tsc --noEmit`, `npm run build`.
4. Review the change set (correctness, security of the new routes: ownership checks on every journey and recording id, country check on VietQR, deletion of R2 objects).
5. Update this plan's status, the design plan's phase 4, the README (features, routes, local setup with the seed and `DEV_NOW`), and commit.
