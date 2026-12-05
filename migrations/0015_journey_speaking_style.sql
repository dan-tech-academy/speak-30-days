-- The speaking style picked when a journey is set up: `speaking_style` is a JSON list of style keys in the order setup
-- shows them (SPEAKING_STYLE_KEYS in lib/journey-rules.ts), and `speaking_style_other` the person's own words, on one
-- line. The outline, every daily script, the coach's review and its edits are written in that style. A journey set up
-- before this column existed has no style ('[]' and ''), and its AI calls follow the persona's communication style.
ALTER TABLE plans ADD COLUMN speaking_style TEXT NOT NULL DEFAULT '[]';
ALTER TABLE plans ADD COLUMN speaking_style_other TEXT NOT NULL DEFAULT '';
