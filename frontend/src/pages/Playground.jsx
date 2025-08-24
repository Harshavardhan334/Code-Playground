import { useState, useEffect, useRef, useCallback } from "react";
import CodeEditor from "../components/Editor";
import TestCard from "../components/TestCard";
import Console from "../components/Console";
import DebugPanel from "../components/DebugPanel";
import Navbar from "../components/Navbar";
import axios from "axios";

export default function Playground() {
  const [code, setCode] = useState(
`class Solution {
public:
    int add(int a, int b) {
        // Add two numbers
        return a + b;
    }
    
    int subtract(int a, int b) {
        // Subtract b from a
        return a - b;
    }
    
    int multiply(int a, int b) {
        // Multiply two numbers
        return a * b;
    }
    
    int divide(int a, int b) {
        // Divide a by b (integer division)
        if (b == 0) {
            return 0; // Handle division by zero
        }
        return a / b;
    }
};`
  );

  const [testcases, setTestcases] = useState([
    {
      calls: ["add"],
      args: [[1, 2]],
      rawCalls: JSON.stringify(["add"], null, 2),
      rawArgs: JSON.stringify([[1, 2]], null, 2)
    }
  ]);
  
  const [output, setOutput] = useState("");
  const [isRunning, setIsRunning] = useState(false);
  const [language, setLanguage] = useState("cpp");
  const [activeTab, setActiveTab] = useState("testcases"); // testcases, console, or debug
  const [executionTime, setExecutionTime] = useState(null);
  const [editorWidth, setEditorWidth] = useState(65); // percentage
  const [breakpoints, setBreakpoints] = useState({});
  const [currentLine, setCurrentLine] = useState(null);
  const isResizing = useRef(false);

  // Update code when language changes
  useEffect(() => {
    const defaults = {
      cpp: `class Solution {
public:
    int add(int a, int b) {
        // Add two numbers
        return a + b;
    }
    
    int subtract(int a, int b) {
        // Subtract b from a
        return a - b;
    }
    
    int multiply(int a, int b) {
        // Multiply two numbers
        return a * b;
    }
    
    int divide(int a, int b) {
        // Divide a by b (integer division)
        if (b == 0) {
            return 0; // Handle division by zero
        }
        return a / b;
    }
};`,
  python: `class Solution:
    def add(self, a: int, b: int) -> int:
        # Add two numbers
        return a + b
    
    def subtract(self, a: int, b: int) -> int:
        # Subtract b from a
        return a - b
    
    def multiply(self, a: int, b: int) -> int:
        # Multiply two numbers
        return a * b
    
    def divide(self, a: int, b: int) -> int:
        # Divide a by b (integer division)
        if b == 0:
            return 0  # Handle division by zero
        return a // b
    
    def power(self, a: int, b: int) -> int:
        # Calculate a to the power of b
        return a ** b`,
      java: `class Solution {
    public int add(int a, int b) {
        // Add two numbers
        return a + b;
    }
    
    public int subtract(int a, int b) {
        // Subtract b from a
        return a - b;
    }   
    
    public int multiply(int a, int b) {
        // Multiply two numbers
        return a * b;
    }
    
    public int divide(int a, int b) {
        // Divide a by b (integer division)
        if (b == 0) {
            return 0; // Handle division by zero
        }
        return a / b;
    }
    
    public int power(int a, int b) {
        // Calculate a to the power of b
        return (int) Math.pow(a, b);
    }
}`,
    };
    if (defaults[language]) {
      setCode(defaults[language]);
    }
    // Clear breakpoints when language changes
    setBreakpoints({});
    // Clear output when language changes
    setOutput("");
    setExecutionTime(null);
    setCurrentLine(null);
  }, [language]);

  const runCode = useCallback(async () => {
    setIsRunning(true);
    setOutput("");
    setExecutionTime(null);
    const startTime = performance.now();

    // Check if backend is available
    // Directly check backend health at root
    try {
      await axios.get("http://localhost:8000/", { timeout: 5000 });
    } catch {
      const errorResponse = {
        ok: false,
        error: "Backend Unavailable",
        details: "Cannot connect to the backend server. Please make sure it's running on port 8000.",
        exit_code: -1,
        stderr: "Backend connection failed",
        results: []
      };
      setOutput(JSON.stringify(errorResponse));
      setIsRunning(false);
      return;
  }

    // Validate code
    if (!code || code.trim().length === 0) {
      const errorResponse = {
        ok: false,
        error: "No code provided. Please write some code before running.",
        exit_code: -1,
        stderr: "No code provided",
        results: []
      };
      setOutput(JSON.stringify(errorResponse));
      setIsRunning(false);
      return;
    }

    // Validate test cases
    if (!testcases || testcases.length === 0) {
      const errorResponse = {
        ok: false,
        error: "No test cases provided. Please add at least one test case.",
        exit_code: -1,
        stderr: "No test cases provided",
        results: []
      };
      setOutput(JSON.stringify(errorResponse));
      setIsRunning(false);
      return;
    }

    // Validate that test cases have valid structure
    const validTestCases = testcases.filter(tc => 
      tc.calls && tc.calls.length > 0 && 
      tc.args && tc.args.length > 0 &&
      !tc.callError && !tc.argError
    );

    if (validTestCases.length === 0) {
      const errorResponse = {
        ok: false,
        error: "Invalid test case structure. Each test case must have function calls and arguments.",
        details: "Please fix the JSON format errors in your test cases before running.",
        exit_code: -1,
        stderr: "Invalid test case structure",
        results: []
      };
      setOutput(JSON.stringify(errorResponse));
      setIsRunning(false);
      return;
    }

    try {
      const requestData = { 
        language,
        code, 
        tests: validTestCases.map(tc => ({
          calls: [{
            function: tc.calls[0], // Use the first function call
            args: tc.args[0]       // Use the first set of arguments
          }]
        }))
      };
      
      console.log("Sending request:", requestData);
      
      // Show loading message
      setOutput(JSON.stringify({
        ok: true,
        exit_code: null,
        stderr: "",
        results: [],
        stdout: "Executing code...",
        loading: true
      }));
      
      const res = await axios.post("http://localhost:8000/run", requestData, {
        timeout: 30000 // 30 second timeout
      });
      
      console.log("Backend response:", res.data);
      const endTime = performance.now();
      setExecutionTime(Math.round(endTime - startTime));
      
      // Set the response data directly - Console component will parse it
      setOutput(JSON.stringify(res.data));
      
    } catch (err) {
      let errorMessage = "Unknown error";
      let errorDetails = "";
      
      if (err.response) {
        // Server responded with error status
        const status = err.response.status;
        const data = err.response.data;
        
        if (status === 400) {
          errorMessage = "Bad Request";
          errorDetails = data?.detail || data?.error || data?.message || "Invalid request format";
        } else if (status === 500) {
          errorMessage = "Server Error";
          errorDetails = data?.detail || data?.error || data?.message || "Internal server error";
        } else {
          errorMessage = `HTTP ${status}: ${err.response.statusText}`;
          errorDetails = data?.detail || data?.error || data?.message || "Request failed";
        }
      } else if (err.request) {
        // Request was made but no response received
        errorMessage = "Connection Error";
        errorDetails = "No response from server. Please check if the backend is running on port 8000.";
      } else if (err.code === 'ECONNABORTED') {
        // Request timeout
        errorMessage = "Timeout Error";
        errorDetails = "Request timed out after 30 seconds. Your code may be taking too long to execute.";
      } else {
        // Something else happened
        errorMessage = "Network Error";
        errorDetails = err.message || "An unexpected error occurred";
      }
      
      console.error("Error details:", err);
      
      // Create a proper error response format for the Console
      const errorResponse = {
        ok: false,
        error: errorMessage,
        details: errorDetails,
        exit_code: -1,
        stderr: `${errorMessage}: ${errorDetails}`,
        results: []
      };
      
      setOutput(JSON.stringify(errorResponse));
    } finally {
      setIsRunning(false);
    }
  }, [code, testcases, language]);

  // Handle debug messages
  const handleDebugMessage = (message) => {
    console.log("Debug message:", message);
    if (message?.type === "currentLine") {
      setCurrentLine(message.line || null);
    }
  };

  // Handle breakpoints change
  const handleBreakpointsChange = (newBreakpoints) => {
    setBreakpoints(newBreakpoints);
  };

  // Handle test cases change
  const handleTestCasesChange = (newTestCases) => {
    setTestcases(newTestCases);
    // Clear output when test cases change
    setOutput("");
    setExecutionTime(null);
  };

  // Validate test cases in real-time
  const validateTestCases = () => {
    if (!testcases || testcases.length === 0) return false;
    
    return testcases.every(tc => 
      tc.calls && tc.calls.length > 0 && 
      tc.args && tc.args.length > 0 &&
      !tc.callError && !tc.argError
    );
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.ctrlKey && e.key === 'Enter') {
        e.preventDefault();
        runCode();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [runCode]);

  // Resize handler
  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!isResizing.current) return;
      
      const container = document.querySelector('.main-content');
      if (!container) return;
      
      const containerRect = container.getBoundingClientRect();
      const newWidth = ((e.clientX - containerRect.left) / containerRect.width) * 100;
      
      // Limit width between 30% and 85%
      const clampedWidth = Math.max(30, Math.min(85, newWidth));
      setEditorWidth(clampedWidth);
      document.body.style.cursor = 'col-resize';
    };

    const handleMouseUp = () => {
      isResizing.current = false;
      document.body.style.cursor = 'default';
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = 'default';
    };
  }, []);

  return (
    <div className="h-screen w-screen bg-gray-900 text-white flex flex-col overflow-hidden">
      {/* Top Navigation Bar */}
      <Navbar 
        language={language}
        setLanguage={setLanguage}
        isRunning={isRunning}
        onRunCode={runCode}
        canRun={validateTestCases()}
      />

      {/* Main Content - Full Screen */}
      <div className="flex-1 flex overflow-hidden main-content">
        {/* Left: Code Editor - Resizable */}
        <div 
          className="flex flex-col min-w-0"
          style={{ width: `${editorWidth}%` }}
        >
          <div className="flex-1 w-full h-full">
            <CodeEditor 
              code={code} 
              setCode={setCode} 
              language={language}
              breakpoints={breakpoints}
              currentLine={currentLine}
              onBreakpointsChange={handleBreakpointsChange}
            />
          </div>
        </div>

        {/* Resize Handle */}
        <div
          className="w-1 bg-gray-600 hover:bg-blue-500 cursor-col-resize transition-colors flex-shrink-0"
          onMouseDown={() => {
            isResizing.current = true;
          }}
          title="Drag to resize"
        />

        {/* Right: Testcases, Console & Debug - Flexible width */}
        <div 
          className="flex flex-col border-l border-gray-700 flex-shrink-0"
          style={{ width: `${100 - editorWidth}%` }}
        >
          {/* Tabs */}
          <div className="flex bg-gray-800 border-b border-gray-700 flex-shrink-0">
            <button
              onClick={() => setActiveTab("testcases")}
              className={`flex-1 px-4 py-2 text-sm font-medium transition-colors ${
                activeTab === "testcases"
                  ? "bg-blue-600 text-white"
                  : "text-gray-400 hover:text-white hover:bg-gray-700"
              }`}
            >
              Test Cases
            </button>
            <button
              onClick={() => setActiveTab("console")}
              className={`flex-1 px-4 py-2 text-sm font-medium transition-colors ${
                activeTab === "console"
                  ? "bg-blue-600 text-white"
                  : "text-gray-400 hover:text-white hover:bg-gray-700"
              }`}
            >
              Console
            </button>
            <button
              onClick={() => setActiveTab("debug")}
              className={`flex-1 px-4 py-2 text-sm font-medium transition-colors ${
                activeTab === "debug"
                  ? "bg-blue-600 text-white"
                  : "text-gray-400 hover:text-white hover:bg-gray-700"
              }`}
            >
              Debug
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-hidden">
            {activeTab === "testcases" ? (
              <TestCard 
                testcases={testcases} 
                setTestcases={handleTestCasesChange} 
              />
            ) : activeTab === "console" ? (
              <Console 
                output={output} 
                isRunning={isRunning}
                executionTime={executionTime}
                onClear={() => setOutput("")}
              />
            ) : (
              <DebugPanel 
                language={language}
                code={code}
                breakpoints={breakpoints}
                onMessage={handleDebugMessage}
                onBreakpointsChange={handleBreakpointsChange}
              />
            )}
          </div>
        </div>
      </div>

      {/* Bottom Status Bar */}
      <div className="bg-gray-800 border-t border-gray-700 px-4 py-1 flex items-center justify-between text-xs flex-shrink-0">
        <div className="flex items-center space-x-4">
          <span className="text-gray-400" title={`Current language: ${language.toUpperCase()}`}>
            Language: {language.toUpperCase()}
          </span>
          <span className="text-gray-400" title={`Code has ${code.split('\n').length} lines`}>
            Lines: {code.split('\n').length}
          </span>
          {Object.keys(breakpoints).length > 0 && (
            <span className="text-red-400">
              Breakpoints: {Object.values(breakpoints).flat().length}
            </span>
          )}
          {!validateTestCases() && (
            <span className="text-yellow-400">
              ⚠️ Test cases need attention
            </span>
          )}
          {executionTime && (
            <span className="text-green-400">
              Execution: {executionTime}ms
            </span>
          )}
        </div>
        <div className="text-gray-400">
          Ctrl+Enter to run code • Click line numbers to set breakpoints
        </div>
      </div>
    </div>
  );
}
