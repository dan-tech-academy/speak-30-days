---
title: Give every video take a moving GIF thumbnail
status: done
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
  second into a small canvas (the take's own framing, not the mirrored preview, downscaled smoothly), and
  encodes the frames during Review with gifenc: one palette for every frame, and a pixel that has not changed
  beyond the camera's grain stays transparent, so a talking head costs 80 to 200 KB even in dim light.
- It is uploaded after the take and its analysis audio, the way the analysis audio is, and not at all above
  the server's 3 MB cap. `PUT /api/recordings/:id/preview` stores it once per video take at
  `users/:user/recordings/:id/preview-<uuid>.gif` (private R2; each attempt writes its own file, so one that
  loses a race removes only its own), counts it in the storage used, and deleting the take removes it and
  gives the bytes back.
- `GET /api/recordings/:id/preview` serves it to its owner as `private, no-cache` with an ETag: the browser
  asks again before each use (304 from the row alone), so a deleted take or a signed-out browser stops
  showing it. `?still=1` serves its first frame alone, cut from the GIF without decoding, for people who ask
  for reduced motion (a `<picture>` source, and the Feedback poster once the browser has said which it wants).
- A take without a GIF (an audio take, an older take, a GIF that failed) keeps the stand-in figure.
- Server-side ffmpeg is not used: the media stack is not deployed in production (it needs Workers Paid and
  Containers).

## Data

Migration `0011_recording_preview.sql`: `recordings.preview_r2_key TEXT` and
`recordings.preview_size_bytes INTEGER NOT NULL DEFAULT 0`.

## Files

- `lib/take-preview.ts` (timings, size, address, the first-frame cut), `lib/take-preview-encode.ts` (the
  encoder), `lib/gifenc.d.ts` (types for gifenc), and `lib/take-preview.test.ts`.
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

### Review round (2026-12-02)

An independent review found no critical or high issue. Applied from it: the revalidated private cache
(a year-long immutable cache kept face clips readable after a delete or sign-out), a file per upload attempt
(an overlapping, larger attempt could replace the counted GIF), the GIF sent after the take and skipped
above the cap, the grain-aware threshold (the reviewer measured 1.3 to 2.6 MB at heavy grain; it is now
under 200 KB, capped so a moving camera still updates), the hover lean-in for GIF tiles, no poster before
the motion preference is known, and loader and overlap tests. Afterwards: 564 tests pass, `tsc` is clean,
the build completes, and a new take in the browser stored its GIF, revalidated with 304 and leaned in under
the pointer. The same overlap exists in the analysis-audio route, which is left to its own task.

### Play on hover (owner, 2026-12-02)

Asked whether the GIFs should keep looping on screen, the owner answered: "có thể không cần lặp, chỉ play khi
được hover (giống youtube)". Every take's picture is now the GIF's first frame. The GIF above it is hidden
until the take is hovered or has the keyboard's focus; a touch screen, which cannot hover, plays a take while
it crosses the middle fifth of the screen, as a video feed does. Reduced motion never shows it, and the
Feedback player's poster is the still. The hidden GIF is lazy, so a page loads only the stills (about 35 KB
each) and a GIF the first time it plays. Checked in Chromium: at rest only the stills load; hover and focus
show the GIF, leaving hides it; reduced motion keeps the still under the pointer; on an iPhone 13 profile the
row in the middle plays and stops once scrolled away.

## Release and backfill (2026-12-02)

- Before the release, D1 Time Travel bookmark `000002fa-00000000-00005135-a57d2486e7222a6195b1f2b65adb750a`
  (16:06:38 UTC). With the owner's approval `main` was fast-forwarded to `bf3a178`; Deploy run 46922533160
  passed every step and applied `0011`. Production has `preview_r2_key` and `preview_size_bytes`, and the
  preview route answers 401 without a session.
- Before the backfill, bookmark `000002fb-00000002-00005135-f2fc5de6e95de4286158648d7855cbaa` (16:15:26 UTC).
  The one video take recorded before previews (136 s, 1280 x 720) got its GIF from seconds 2 to 5, made by
  the app's own encoder from the stored file decoded with ffmpeg: 197,118 bytes, 400 x 225, 30 frames. It was
  stored under a file of its own and recorded with the owner's storage in one guarded batch, as the route does.
  The downloaded take was deleted as soon as the GIF was made.
