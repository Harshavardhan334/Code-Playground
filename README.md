# Code Playground

A web-based code execution environment that supports multiple programming languages (Python, C++, Java) with a modern React frontend and FastAPI backend.

## Features

- **Multi-language Support**: Python, C++, and Java
- **Real-time Code Execution**: Execute code with test cases
- **Modern UI**: Built with React, Monaco Editor, and Tailwind CSS
- **Secure Execution**: Code runs in isolated Docker containers
- **Test Case Management**: Create and manage multiple test cases
- **Real-time Output**: See execution results and errors instantly

## Architecture

- **Frontend**: React + Vite + Monaco Editor + Tailwind CSS
- **Backend**: FastAPI + Python
- **Execution**: Docker containers for each language
- **Communication**: REST API with CORS support

## Prerequisites

- Python 3.8+
- Node.js 16+
- Docker
- Git

## Setup Instructions

### 1. Clone the Repository

```bash
git clone <repository-url>
cd Code-Playground
```

### 2. Backend Setup

```bash
# Create and activate virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Build Docker images for code execution
bash rebuild_docker.sh
```

### 3. Frontend Setup

```bash
# Navigate to frontend directory
cd frontend

# Install dependencies
npm install
```

### 4. Running the Application

#### Start the Backend

```bash
# From the root directory
uvicorn app.api.main:app --reload
```

The backend will be available at `http://localhost:8000`

#### Start the Frontend

```bash
# From the frontend directory
npm run dev
```

The frontend will be available at `http://localhost:5173`

## Usage

1. **Select Language**: Choose from Python, C++, or Java
2. **Write Code**: Use the Monaco editor to write your code
3. **Create Test Cases**: Add test cases with function calls and arguments
4. **Run Code**: Click "Run Code" or press Ctrl+Enter
5. **View Results**: Check the console tab for execution results

### Test Case Format

- **Function Calls**: `["ClassName", "functionName"]`
- **Arguments**: `[[constructor_args], [function_args]]`

Example:
```json
{
  "calls": ["Solution", "add"],
  "args": [[], [5, 3]]
}
```

## API Endpoints

### POST /run

Execute code with test cases.

**Request Body:**
```json
{
  "language": "python|cpp|java",
  "code": "string",
  "tests": [
    {
      "calls": [
        {
          "function": "string",
          "args": "any"
        }
      ]
    }
  ]
}
```

**Response:**
```json
{
  "ok": true,
  "results": [
    {
      "case": 0,
      "call": 0,
      "ok": true,
      "result": "any"
    }
  ]
}
```

## Docker Images

The application uses three Docker images for code execution:

- `runner-python:latest` - Python 3.12 execution environment
- `runner-cpp:latest` - C++ execution environment with GCC
- `runner-java:latest` - Java 21 execution environment with Gson

## Development

### Project Structure

```
Code-Playground/
├── app/
│   ├── api/
│   │   ├── main.py          # FastAPI application
│   │   ├── models.py        # Pydantic models
│   │   ├── wrapper.py       # Code wrapper generators
│   │   └── sandbox.py       # Docker execution
│   └── runners/
│       ├── python/
│       ├── cpp/
│       └── java/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   └── App.jsx
│   └── package.json
├── requirements.txt
└── README.md
```

### Adding New Languages

1. Create a new Dockerfile in `app/runners/<language>/`
2. Add execution logic in `app/api/sandbox.py`
3. Add wrapper generation in `app/api/wrapper.py`
4. Update the frontend language selector
5. Add language to the API models

## Security

- Code execution is isolated in Docker containers
- Network access is disabled in containers
- Resource limits are enforced (CPU, memory, processes)
- Timeout limits prevent infinite loops

## Troubleshooting

### Common Issues

1. **Docker not running**: Make sure Docker is installed and running
2. **Port conflicts**: Ensure ports 8000 and 5173 are available
3. **CORS errors**: Check that the backend CORS settings match the frontend URL
4. **Docker images not found**: Run `bash rebuild_docker.sh` to build images

### Testing Backend

```bash
python test_backend.py
```

## License

This project is licensed under the MIT License.
