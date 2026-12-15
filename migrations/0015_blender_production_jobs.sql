-- Remote Blender production queue. Jobs are owner-scoped and only the
-- authenticated NEXUS API can enqueue them; the worker uses a separate token.
CREATE TABLE IF NOT EXISTS blender_production_jobs (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('queued','running','completed','failed')),
  prompt TEXT NOT NULL,
  asset_id TEXT,
  plan_json TEXT NOT NULL,
  result_json TEXT,
  error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_blender_jobs_queue ON blender_production_jobs(status, created_at);
CREATE INDEX IF NOT EXISTS idx_blender_jobs_owner ON blender_production_jobs(owner_id, created_at DESC);
