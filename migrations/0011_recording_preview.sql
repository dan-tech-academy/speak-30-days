-- A video take's moving thumbnail: about three seconds of the take as a looping GIF, made in the browser while
-- the take is recorded and stored beside it (users/<user>/recordings/<take>/preview.gif). Its bytes count in
-- the storage used, like the analysis audio's, and are given back when the take is deleted.
ALTER TABLE recordings ADD COLUMN preview_r2_key TEXT;
ALTER TABLE recordings ADD COLUMN preview_size_bytes INTEGER NOT NULL DEFAULT 0;
