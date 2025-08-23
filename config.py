"""
Configuration settings for Code Playground
"""

import os
from typing import List

# Development settings
DEBUG = os.getenv("DEBUG", "true").lower() == "true"

# Server settings
BACKEND_HOST = os.getenv("BACKEND_HOST", "0.0.0.0")
BACKEND_PORT = int(os.getenv("BACKEND_PORT", "8000"))
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173")

# CORS settings
ALLOWED_ORIGINS: List[str] = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]

# Docker settings
DOCKER_TIMEOUT = int(os.getenv("DOCKER_TIMEOUT", "6"))
DOCKER_CPU_LIMIT = os.getenv("DOCKER_CPU_LIMIT", "1")
DOCKER_MEMORY_LIMIT = os.getenv("DOCKER_MEMORY_LIMIT", "256m")
DOCKER_PIDS_LIMIT = int(os.getenv("DOCKER_PIDS_LIMIT", "128"))

# Supported languages
SUPPORTED_LANGUAGES = ["python", "cpp", "java"]

# File size limits
MAX_CODE_SIZE = int(os.getenv("MAX_CODE_SIZE", "10000"))  # 10KB
MAX_TEST_CASES = int(os.getenv("MAX_TEST_CASES", "10"))

# Security settings
ENABLE_NETWORK_ACCESS = os.getenv("ENABLE_NETWORK_ACCESS", "false").lower() == "true"
