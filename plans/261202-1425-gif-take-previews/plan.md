---
title: Give every video take a moving GIF thumbnail
status: in-progress
created: 2026-12-02
branch: claude/friendly-einstein-y2swef
---

# GIF thumbnails for video takes

## Outcome

Every video take shows a short looping GIF cut from the take itself wherever the take's picture appears.
Today every take shows the same gray camera stand-in figure (`app/components/journeys-cam.tsx`), and the
Feedback player shows a still frame. Audio takes keep the figure.

## Decisions (owner, 2026-12-02)

1. A GIF, not a still: "Mỗi video quay được tôi cần có thumbnail (dạng gif), không phải ảnh tĩnh như hiện tại."
2. The GIF is one continuous stretch of about 3 seconds, starting at second 2 of the take, once the speaker
   is talking.
3. It shows on Takes (phone), the takes of Journeys (large screen), Day detail (the open take before Play and
   the other takes' rows), Complete (Day 1 and the last day) and the Feedback player before it plays.
4. The one video take already in production gets its GIF made after the release.

## Approach

- The browser makes the GIF while recording. From second 2 to second 5 it samples the live camera ten times a
  second into a small canvas (the take's own framing, not the mirrored preview), and encodes the frames
  during Review with gifenc: one palette for every frame, and a pixel that has not visibly changed stays
  transparent, so a talking head costs a few hundred KB.
- It is uploaded after the take and its analysis audio, the way the analysis audio is.
  `PUT /api/recordings/:id/preview` stores it once per video take at `users/:user/recordings/:id/preview.gif`
  (private R2), counts it in the storage used, and deleting the take removes it and gives the bytes back.
- `GET /api/recordings/:id/preview` serves it to its owner. `?still=1` serves its first frame alone, cut from
  the GIF without decoding, for people who ask for reduced motion (a `<picture>` source), since the rest of
  the app's motion stands still for them.
- A take without a GIF (an audio take, an older take, a GIF that failed) keeps the stand-in figure.
- Server-side ffmpeg is not used: the media stack is not deployed in production (it needs Workers Paid and
  Containers).

## Data

Migration `0011_recording_preview.sql`: `recordings.preview_r2_key TEXT` and
`recordings.preview_size_bytes INTEGER NOT NULL DEFAULT 0`.

## Files

- `lib/take-preview-gif.ts` and its test: the encoder, the first-frame cut, the frame size.
- `app/api/recordings/[id]/preview/route.ts` and its test.
- `lib/recording-delete.ts` and its test: the preview's bytes are given back.
- `app/components/take-preview-capture.ts`: sampling the camera. `app/components/recorder.tsx`: start,
  discard on Retake, encode, upload.
- `lib/journeys.ts`: `has_preview` on Takes, the day, the take and Complete's two ends.
- `app/components/take-preview.tsx`: the picture, used by `journeys-takes.tsx`, `journeys-day-takes.tsx`,
  `journeys-complete.tsx` and `session-feedback-player.tsx`.
- `app/styles/app.css`, `app/styles/motion.css`: the picture's fit and its arrival. The canvas copies
  (`kit.css`, `web.css`, `screens/`) stay untouched.

## Validation

- `npx vitest run`, `npx tsc --noEmit`, `npm run build`.
- Local dev with Chromium's fake camera: record a take, see the GIF stored and shown on every screen listed,
  and the still frame under reduced motion.

## Rollback

Revert the commit. The migration only adds columns, which older code ignores. Stored GIFs sit under the
take's prefix and are removed with the take.

## Results (2026-12-02)

- `npx vitest run`: 559 tests pass, including the encoder, the first-frame cut, the preview route and the
  deletion's storage. `npx tsc --noEmit` is clean and `npm run build` completes.
- The encoder, measured on a synthetic talking head of 30 frames: 70 to 270 KB at 400 px depending on grain
  and sway, 50 to 80 ms to encode in Node. Decoded with ffmpeg, every frame matches its source (mean error
  of 7 to 11 summed over red, green and blue), and the still frame equals the GIF's first frame.
- In local dev with Chromium's fake camera: a 13-second take stored a 101 KB GIF (400 x 225, 30 frames at
  10 fps). It showed on Takes, Day detail (open take and on a large screen), Journeys on a large screen,
  the Feedback player's poster and, once stored on a finished journey's two ends, Complete. Under reduced
  motion every picture and the poster asked for `?still=1`.

## Backfill after the release

Once the deploy has applied `0011`: note a D1 Time Travel bookmark, make the take's GIF with ffmpeg from
second 2 to second 5 at the same size and rate, upload it to the same key, and set the row and the storage
used exactly as the route does.
