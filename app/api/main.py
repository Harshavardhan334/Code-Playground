from traceback import print_tb
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from typing import Dict
import os, json, tempfile, shutil, asyncio
from fastapi import WebSocket, WebSocketDisconnect
from .debug_sandbox import start_debug_session, stop_debug_session
from .dap import DAPClient
import sys
sys.path.append(os.path.dirname(os.path.dirname(os.path.dirname(__file__))))

from config import ALLOWED_ORIGINS, SUPPORTED_LANGUAGES, MAX_CODE_SIZE, MAX_TEST_CASES
from .models import RunRequest
from .wrapper import generate_python_wrapper, generate_cpp_wrapper, generate_java_wrapper
from .sandbox import exec_python, exec_cpp, exec_java



app = FastAPI(title="Code Playground API", version="1.0.0")

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

pythonImport  = """from typing import List, Dict, Set, Tuple, Optional, Any
import sys
import math
import heapq
import collections
import itertools
import functools

"""


@app.get("/")
def health_check():
    return {"status": "healthy", "message": "Code Playground API is running"}


@app.post("/run")
def run_code(payload: RunRequest) -> Dict:
    # Validate input
    if payload.language not in SUPPORTED_LANGUAGES:
        raise HTTPException(400, f"Unsupported language. Supported: {SUPPORTED_LANGUAGES}")
    
    if len(payload.code) > MAX_CODE_SIZE:
        raise HTTPException(400, f"Code too large. Max size: {MAX_CODE_SIZE} characters")
    
    if len(payload.tests) > MAX_TEST_CASES:
        raise HTTPException(400, f"Too many test cases. Max: {MAX_TEST_CASES}")
    
    tmpdir = tempfile.mkdtemp(prefix="runner_")
    try:
        if payload.language == "python":
            # Save user code
            with open(os.path.join(tmpdir, "solution.py"), "w", encoding="utf-8") as f:
                f.write(pythonImport+payload.code)
            # Save wrapper
            wrapper = generate_python_wrapper([tc.model_dump() for tc in payload.tests])
            with open(os.path.join(tmpdir, "main.py"), "w", encoding="utf-8") as f:
                f.write(wrapper)
            return exec_python(tmpdir)

        elif payload.language == "cpp":
            # Expect user code as solution.cpp (class Solution {...})
            with open(os.path.join(tmpdir, "solution.cpp"), "w", encoding="utf-8") as f:
                f.write("using namespace std;\n" + payload.code)
            main_cpp = generate_cpp_wrapper([tc.model_dump() for tc in payload.tests])
            with open(os.path.join(tmpdir, "main.cpp"), "w", encoding="utf-8") as f:
                f.write(main_cpp)
            return exec_cpp(tmpdir)

        elif payload.language == "java":
            # Expect user code as Solution.java
            with open(os.path.join(tmpdir, "Solution.java"), "w", encoding="utf-8") as f:
                f.write("import java.util.*;\n" +payload.code)
            main_java = generate_java_wrapper([tc.model_dump() for tc in payload.tests])
            with open(os.path.join(tmpdir, "Main.java"), "w", encoding="utf-8") as f:
                f.write(main_java)
            return exec_java(tmpdir)

        else:
            raise HTTPException(400, "Unsupported language")

    except Exception as e:
        print(f"Error in run_code: {e}")
        raise HTTPException(500, f"Internal server error: {str(e)}")
    finally:
        # ephemeral; remove temp folder after run
        shutil.rmtree(tmpdir, ignore_errors=True)




# WebSocket handler (add inside FastAPI app)
@app.websocket("/debug/session")
async def debug_session(ws: WebSocket):
    await ws.accept()
    session = None
    dap = None
    try:
        # Expect start message
        msg = await ws.receive_json()
        if msg.get("type") != "start":
            await ws.send_json({"type":"error","message":"first message must be {type:'start', ...}"})
            await ws.close()
            return

        language = msg.get("language")
        files = msg.get("files", {})   # dict filename->content
        breakpoints = msg.get("breakpoints", {})  # { "file": [lines] }

        session = await start_debug_session(language, files)
        if "error" in session:
            await ws.send_json({"type":"error","message":"compile failed","details":session})
            await ws.close()
            return

        proc = session["proc"]

        if session["type"] == "dap":
            dap = DAPClient(proc)

            # initialize
            init_resp = await dap.send_request("initialize", {
                "adapterID": "codeplayground",
                "pathFormat": "path",
                "linesStartAt1": True,
                "columnsStartAt1": True,
            })
            # Launch - arguments differ per language
            if language == "python":
                launch_args = {"program": "/work/runner.py", "cwd": "/work", "stopOnEntry": True}
            elif language == "cpp":
                launch_args = {"program": "/work/main", "cwd": "/work", "stopOnEntry": True}
            else:
                launch_args = {"cwd": "/work", "stopOnEntry": True}

            await dap.send_request("launch", launch_args)

            # Wait for 'initialized' event before setting breakpoints as per DAP spec
            try:
                while True:
                    ev = await dap.get_event()
                    # forward initialized to client for transparency
                    if ev.get("type") == "event" and ev.get("event") == "initialized":
                        await ws.send_json({"type": "dap_event", "event": ev})
                        break
                    # Some adapters might emit output or other events before initialized; forward them too
                    await ws.send_json({"type": "dap_event", "event": ev})
            except Exception:
                # proceed anyway; some adapters may not send 'initialized' explicitly
                pass

            # Set provided breakpoints now that adapter is ready
            for fname, lines in (breakpoints or {}).items():
                await dap.send_request("setBreakpoints", {
                    "source": {"path": f"/work/{fname}"},
                    "breakpoints": [{"line": ln} for ln in lines]
                })

            # It's generally safe to send empty exception breakpoints
            try:
                await dap.send_request("setExceptionBreakpoints", {"filters": []})
            except Exception:
                pass

            # configuration done
            await dap.send_request("configurationDone", {})

            # optional: fetch initial threads so client can choose
            try:
                threads_resp = await dap.send_request("threads", {})
                await ws.send_json({"type": "threads_result", "result": threads_resp})
            except Exception:
                pass

            await ws.send_json({"type":"started", "language": language})

            # pump DAP events -> websocket
            async def dap_pump():
                while True:
                    ev = await dap.get_event()
                    await ws.send_json({"type":"dap_event", "event": ev})

            pump_task = asyncio.create_task(dap_pump())

            # handle incoming frontend commands
            while True:
                cmd = await ws.receive_json()
                ctype = cmd.get("type")
                if ctype == "continue":
                    await dap.send_request("continue", {"threadId": cmd.get("threadId", 1)})
                elif ctype == "next":
                    await dap.send_request("next", {"threadId": cmd.get("threadId", 1)})
                elif ctype == "stepIn":
                    await dap.send_request("stepIn", {"threadId": cmd.get("threadId", 1)})
                elif ctype == "stepOut":
                    await dap.send_request("stepOut", {"threadId": cmd.get("threadId", 1)})
                elif ctype == "threads":
                    resp = await dap.send_request("threads", {})
                    await ws.send_json({"type":"threads_result", "result": resp})
                elif ctype == "stackTrace":
                    threadId = cmd.get("threadId", 1)
                    resp = await dap.send_request("stackTrace", {"threadId": threadId, "startFrame":0, "levels":50})
                    await ws.send_json({"type":"stackTrace_result", "result": resp})
                elif ctype == "scopes":
                    frameId = cmd.get("frameId")
                    resp = await dap.send_request("scopes", {"frameId": frameId})
                    await ws.send_json({"type":"scopes_result", "result": resp})
                elif ctype == "variables":
                    ref = cmd.get("variablesReference")
                    resp = await dap.send_request("variables", {"variablesReference": ref})
                    await ws.send_json({"type":"variables_result", "result": resp})
                elif ctype == "evaluate":
                    expr = cmd.get("expression", "")
                    frameId = cmd.get("frameId")
                    args = {"expression": expr}
                    if frameId is not None:
                        args["frameId"] = frameId
                    resp = await dap.send_request("evaluate", args)
                    await ws.send_json({"type":"evaluate_result", "result": resp})
                elif ctype == "setBreakpoints":
                    file = cmd.get("file")
                    lines = cmd.get("lines", [])
                    resp = await dap.send_request("setBreakpoints", {
                        "source": {"path": f"/work/{file}"}, "breakpoints": [{"line": l} for l in lines]
                    })
                    await ws.send_json({"type":"setBreakpoints_result", "result": resp})
                elif ctype == "stop":
                    await ws.send_json({"type":"stopping"})
                    pump_task.cancel()
                    break
                else:
                    await ws.send_json({"type":"error","message":"unknown command","cmd": cmd})
            # end while

        elif session["type"] == "jdb":
            # SIMPLE jdb bridge (MVP). We'll forward text between jdb and the client.
            proc = session["proc"]
            await ws.send_json({"type":"started", "language":"java", "mode":"jdb"})
            async def read_jdb():
                while True:
                    out = await proc.stdout.readline()
                    if not out:
                        await ws.send_json({"type":"terminated"})
                        return
                    await ws.send_json({"type":"jdb_output", "text": out.decode(errors='ignore')})
            reader_task = asyncio.create_task(read_jdb())

            while True:
                cmd = await ws.receive_json()
                if cmd.get("type") == "jdb_cmd":
                    # write raw jdb command
                    text = cmd.get("text","")
                    proc.stdin.write((text + "\n").encode("utf-8"))
                    await proc.stdin.drain()
                elif cmd.get("type") == "stop":
                    reader_task.cancel()
                    break
                else:
                    await ws.send_json({"type":"error","message":"unknown jdb command"})
        # end if session type

    except WebSocketDisconnect:
        pass
    except Exception as e:
        await ws.send_json({"type":"error","message": str(e)})
    finally:
        # cleanup
        try:
            if dap:
                await dap.close()
        except Exception:
            pass
        if session:
            await stop_debug_session(session)
        try:
            await ws.close()
        except Exception:
            pass
