---
phase: 3
title: Draw the missing large-screen screens and states on the canvas
status: pending
---

# Phase 3: Draw what the design does not show yet

## Goal

New artboards on the canvas for every large-screen version and every state the app needs but the canvas lacks, so the owner can approve them before anything is built (owner decisions 1, 2, 3 and 7 in `plan.md`).

## Where and how

- Work only in `$S/canvas/project/`: add new `*.dc.html` files. Do not edit `canvas.json`, `kit.css`, `web.css` or existing artboards; the orchestrator integrates the index and publishes. If an existing artboard or the kit needs a change, report it instead.
- Follow the design plan `plans/261129-1304-on-air-redesign/plan.md`, above all "Design language", "Copy and layout rules", "Canvas authoring rules" and the voice and terms table. No eyebrow, no explanation beyond a short fact the person needs, no dot separator, no border or hairline, one path on marketing pages, English only, Be Vietnam Pro only, typographic quotes.
- Build from existing pieces. Phone screens copy the structure of the nearest existing phone artboard; large-screen screens copy the patterns of `DeskToday`, `DeskStudio`, `DeskFeedback` and `DeskJourney` (`.a-top` navigation, `.a-main`, `.a-cols`, the same widths and gaps). A state of an existing screen is a new artboard that imports or duplicates that screen with the state applied, named `<Screen><State>` (for example `MainRename`, `DeskFeedbackProcessing`).
- Every new artboard: the head lines of `Main.dc.html`, the single font link, a `data-props` `$preview` equal to its natural size (phone 390 wide, large screens 1440 wide and fluid), English sample content from the design plan's "Sample content" (Dan, his journeys).
- Check each artboard with the preview tools: `cd $S/preview && PORT=4731 node server.mjs` (start it if no server answers on 4731; stop it when you finish if you started it), `node shot.cjs Name:width`, `python3 -I check_copy.py Name`, `node ../forkE/rules.cjs Name:width`, `node ../forkE/contrast.cjs Name:width`, `node eyebrow-audit.cjs Name:width`. Look at every screenshot.

## Agent A: sign-in, onboarding, account, billing, system pages

- Large-screen versions: `DeskLogin`, `DeskOnbGoal`, `DeskOnbAbout`, `DeskOnbSetup`, `DeskOnbCheck`, `DeskOnbReady`, `DeskMe`, `DeskPro` (with the same `vietnam` switch as `Pro`, plus a wrapper `DeskProVietnam`), `DeskVietQR`.
- States, each on the phone and on a large screen: sign-in code wrong or expired and too many requests (`LoginCodeError`); camera or microphone blocked during the device check (`OnbCheckBlocked`); the journey could not be written (`OnbCheckFailed`); editing the speaker profile from Me ("Edit"; `MeEditProfile`); picking the reminder time ("Email at 8:00 PM"; `MeReminderTime`, also used by the reminder row on Done); Me and its app bar for a Free member (`MeFree`: no Pro chip or a Go Pro entry, "Free" membership with storage of 1 GB); the 404 page (`NotFound`); the page reached from "Turn off reminders" in the email (`Unsubscribe`).

## Agent B: practice, journeys, sharing

- Large-screen versions: `DeskPrep`, `DeskReview`, `DeskDone`, `DeskFreeResult`, `DeskComplete`, `DeskDayDetail`.
- States, each on the phone and, where the screen has a large-screen artboard, on a large screen: a locked day (`PrepLocked`); the camera or microphone blocked in the studio (`StudioBlocked`); teleprompter speed among the studio settings, next to "Scroll with", "Text size", "Mirror text" and "Pause text" (`StudioSettings`, `DeskStudioSettings`); saving a take, and the save failing including a full storage (`ReviewSaving`, `ReviewSaveFailed`); feedback being written and feedback failed (`FeedbackProcessing`, `FeedbackFailed`); renaming a journey, opened from "Rename" in the journey's options (`MainRename`, `DeskTodayRename`); saving the share card from Complete (`CompleteShare`); a finished journey in the Journeys list, in its plan and on the large-screen Journeys page (`JourneysFinished`, `JourneyFinished`, `DeskJourneyFinished`); the Today app bar for a Free member (`MainFree`, `DeskTodayFree`); clean-up of a take on the recorded day, Pro only, with its options ("Denoise and enhance audio", "Cut long silences", "Cut filler words"), the cleaning state and the "Original" and "Cleaned" toggle (`DayDetailCleanup`, `DeskDayDetailCleanup`).

## Validation

Every new artboard passes `check_copy.py`, `rules.cjs` (one font, no line), `contrast.cjs` (all text at 4.5:1 or more) and the eyebrow scan (only the camera chips above teleprompter text may match), has no horizontal overflow, and its `$preview` equals its natural size.

## Report

A table: artboard file, width, height, which screen and state it shows, the strings it adds that the design plan does not list. Then the decisions you made that the owner should confirm.
