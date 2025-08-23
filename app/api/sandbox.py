import json
import os
import shutil
import subprocess
import tempfile
from typing import Dict

DOCKER_LIMITS = [
    "--network", "none",
    "--cpus", "1",
    "--memory", "256m",
    "--pids-limit", "128",
]

def run_in_container(image: str, mount_dir: str, cmd: str, timeout_sec: int = 6) -> Dict:
    try:
        p = subprocess.run(
            ["docker", "run", "--rm", "-v", f"{mount_dir}:/work", *DOCKER_LIMITS, image, "bash", "-lc", cmd],
            capture_output=True, text=True, timeout=timeout_sec
        )
        stdout = p.stdout.strip()
        stderr = p.stderr
        results = []
        for line in stdout.splitlines():
            line = line.strip()
            if not line:
                continue
            try:
                results.append(json.loads(line))
            except Exception:
                results.append({"ok": False, "parseError": True, "raw": line})
        return {"ok": True, "exit_code": p.returncode, "results": results, "stderr": stderr}
    except subprocess.TimeoutExpired as e:
        return {"ok": False, "error": "timeout", "stderr": e.stderr or ""}
    except Exception as e:
        return {"ok": False, "error": str(e)}

def exec_python(tmpdir: str):
    return run_in_container("runner-python:latest", tmpdir, "python3 /work/main.py")

def exec_cpp(tmpdir: str):
    return run_in_container(
        "runner-cpp:latest", tmpdir,
        "g++ -O2 -std=c++17 /work/main.cpp -o /tmp/a && /tmp/a"
    )

def exec_java(tmpdir: str):
    return run_in_container(
        "runner-java:latest", tmpdir,
        "javac -cp /usr/share/java/gson.jar:/work /work/Solution.java /work/Main.java && java -cp /usr/share/java/gson.jar:/work Main"
    )
