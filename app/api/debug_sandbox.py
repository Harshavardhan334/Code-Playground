# app/api/debug_sandbox.py
import asyncio, tempfile, os, shutil, json
from typing import Dict, Any
import subprocess
import uuid

DOCKER_FLAGS = [
    "docker", "run", "--rm", "-i",
    "--network", "none",
    "--pids-limit", "128",
    "--cpus", "1",
    "--memory", "256m",
    "--security-opt", "no-new-privileges",
    "--cap-drop", "ALL",
    "-u", "1000:1000"
]

async def _start_process(args):
    proc = await asyncio.create_subprocess_exec(
        *args, stdin=asyncio.subprocess.PIPE,
        stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE
    )
    return proc

def _write_files_into_dir(workdir: str, files: Dict[str,str]):
    for name, content in files.items():
        path = os.path.join(workdir, name)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            f.write(content)

async def _docker_run_compile(td: str, image: str, compile_cmd: str):
    args = DOCKER_FLAGS + ["-v", f"{td}:/work", "-w", "/work", image, "bash", "-lc", compile_cmd]
    # run as blocking subprocess (short-lived). Use asyncio to avoid blocking main loop
    proc = await asyncio.create_subprocess_exec(*args, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE)
    out, err = await proc.communicate()
    return proc.returncode, out.decode(), err.decode()

async def start_debug_session(language: str, files: Dict[str, str]) -> Dict[str, Any]:
    """
    - language: 'python'|'cpp'|'java'
    - files: dict filename->content (we expect runner & user_code files)
    Returns: dict with keys: 'proc' (asyncio subprocess), 'workdir', 'image', 'type'
    """
    td = tempfile.mkdtemp(prefix="dbg_" + str(uuid.uuid4())[:8])
    _write_files_into_dir(td, files)

    if language == "python":
        image = "debugger-python:latest"
        # Start DAP adapter for Python
        docker_cmd = DOCKER_FLAGS + [
            "-v", f"{td}:/work", "-w", "/work",
            image, "python", "-m", "debugpy.adapter"
        ]
        proc = await _start_process(docker_cmd)
        return {"proc": proc, "workdir": td, "image": image, "type": "dap"}

    if language == "cpp":
        image = "debugger-cpp:latest"
        # Compile with debug symbols inside the container
        compile_cmd = "g++ -std=gnu++17 -g -O0 -o main main.cpp"
        rc, out, err = await _docker_run_compile(td, image, compile_cmd)
        if rc != 0:
            shutil.rmtree(td)
            return {"error": "compile", "stdout": out, "stderr": err, "rc": rc}
        docker_cmd = DOCKER_FLAGS + [
            "-v", f"{td}:/work", "-w", "/work",
            image, "lldb-vscode"
        ]
        proc = await _start_process(docker_cmd)
        return {"proc": proc, "workdir": td, "image": image, "type": "dap"}

    if language == "java":
        image = "debugger-java:latest"
        # Compile Java with debug info
        compile_cmd = "javac -g Main.java Solution.java"
        rc, out, err = await _docker_run_compile(td, image, compile_cmd)
        if rc != 0:
            shutil.rmtree(td)
            return {"error": "compile", "stdout": out, "stderr": err, "rc": rc}
        # Start jdb and bridge stdin/stdout over WebSocket (non-DAP)
        docker_cmd = DOCKER_FLAGS + [
            "-v", f"{td}:/work", "-w", "/work",
            image, "jdb", "-classpath", ".", "Main"
        ]
        proc = await _start_process(docker_cmd)
        return {"proc": proc, "workdir": td, "image": image, "type": "jdb"}

    # Unsupported
    shutil.rmtree(td, ignore_errors=True)
    raise ValueError("unsupported language")

async def stop_debug_session(session: Dict[str, Any]):
    proc = session.get("proc")
    try:
        if proc and proc.returncode is None:
            proc.kill()
            await proc.wait()
    except Exception:
        pass
    try:
        shutil.rmtree(session.get("workdir", ""), ignore_errors=True)
    except Exception:
        pass
