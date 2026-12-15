"""Phone-first NEXUS remote Blender worker. Runs Blender headlessly in a cloud container."""
import base64, json, os, subprocess, tempfile, time, urllib.request, urllib.error
from pathlib import Path

API = os.environ["NEXUS_API_URL"].rstrip("/")
TOKEN = os.getenv("NEXUS_API_TOKEN") or os.environ["BLENDER_WORKER_TOKEN"]
POLL_SECONDS = max(2, int(os.getenv("POLL_SECONDS", "5")))
BLENDER = os.getenv("BLENDER_BIN", "blender")
RUN_FOR_SECONDS = max(0, int(os.getenv("RUN_FOR_SECONDS", "0")))

def request(path, payload=None):
    data = None if payload is None else json.dumps(payload).encode()
    req = urllib.request.Request(API + path, data=data, method="GET" if payload is None else "POST",
        headers={"Authorization": "Bearer " + TOKEN, "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=180) as response:
        return json.loads(response.read().decode())

def run_job(job):
    with tempfile.TemporaryDirectory(prefix="nexus-blender-") as temp:
        root = Path(temp)
        plan_path, output = root / "plan.json", root / "out"
        output.mkdir()
        plan_path.write_text(json.dumps(job["plan"]), encoding="utf-8")
        script = Path(__file__).with_name("blender_scene.py")
        subprocess.run([BLENDER, "-b", "--factory-startup", "--python", str(script), "--",
                        str(plan_path), str(output)], check=True, timeout=240,
                       stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        artifacts = {}
        for name in ("asset.glb", "asset.obj", "asset.blend", "preview.png"):
            path = output / name
            if path.exists():
                raw = path.read_bytes()
                if len(raw) > 18 * 1024 * 1024:
                    raise ValueError(name + " exceeds the 18 MB artifact limit")
                artifacts[name] = base64.b64encode(raw).decode("ascii")
        if "asset.glb" not in artifacts or "asset.obj" not in artifacts:
            raise RuntimeError("Blender did not produce both GLB and OBJ exports")
        return artifacts

def main():
    deadline = time.monotonic() + RUN_FOR_SECONDS if RUN_FOR_SECONDS else None
    while deadline is None or time.monotonic() < deadline:
        try:
            response = request("/api/internal/blender/jobs/claim", {})
            job = response.get("job")
            if not job:
                time.sleep(POLL_SECONDS)
                continue
            try:
                artifacts = run_job(job)
                request("/api/internal/blender/jobs/complete", {
                    "jobId": job["id"], "status": "completed", "artifacts": artifacts
                })
            except Exception as exc:
                request("/api/internal/blender/jobs/complete", {
                    "jobId": job["id"], "status": "failed", "error": str(exc)[:800]
                })
        except urllib.error.HTTPError as exc:
            # Configuration/auth errors are not hot-looped.
            print("NEXUS API error:", exc.code, exc.read().decode(errors="replace")[:500], flush=True)
            time.sleep(max(POLL_SECONDS, 15))
        except Exception as exc:
            print("Worker loop error:", repr(exc), flush=True)
            time.sleep(POLL_SECONDS)
    print("NEXUS Blender worker time window complete.", flush=True)

if __name__ == "__main__":
    main()
