-- Live 3D UK Twin telemetry history. The Worker synthesises a deterministic fleet
-- for any instant; each frame served "now" is persisted here so the last 48 hours
-- of playback can be replayed straight out of D1. Rows older than the window are
-- pruned on write, keeping the table bounded.
CREATE TABLE IF NOT EXISTS live_frames (
  captured_at INTEGER PRIMARY KEY,
  vehicles TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_live_frames_captured ON live_frames(captured_at);
