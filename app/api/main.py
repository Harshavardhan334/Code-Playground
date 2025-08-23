from traceback import print_tb
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from typing import Dict
import os, json, tempfile, shutil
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