import { useState, useEffect, useRef } from "react";
import CodeEditor from "../components/Editor";
import TestCard from "../components/TestCard";
import Console from "../components/Console";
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
  const [activeTab, setActiveTab] = useState("testcases"); // testcases or console
  const [executionTime, setExecutionTime] = useState(null);
  const [editorWidth, setEditorWidth] = useState(65); // percentage
  const isResizing = useRef(false);

  // Update code when language changes
  useEffect(() => {
    const getDefaultCode = (lang) => {
      switch (lang) {
        case "cpp":
          return `class Solution {
public:
    int add(int a, int b) {
        // Add two numbers
        return a + b;
    }
    
    int subtract(int a, int b) {
        // Subtract b from a
        return a - b;
    }
};`;
          
        case "python":
          return `class Solution:
    
    def add(self, a: int, b: int) -> int:
        # Add two numbers
        return a + b
    
    def subtract(self, a: int, b: int) -> int:
        # Subtract b from a
        return a - b`;
          
        case "java":
          return `class Solution {

    
    public int add(int a, int b) {
        // Add two numbers
        return a + b;
    }
    
    public int subtract(int a, int b) {
        // Subtract b from a
        return a - b;
    }   
}`;
          
        default:
          return code;
      }
    };

    setCode(getDefaultCode(language));
  }, [language]);

  const runCode = async () => {
    setIsRunning(true);
    setOutput("");
    setExecutionTime(null);
    const startTime = performance.now();

    try {
      const requestData = { 
        language,
        code, 
        tests: testcases.map(tc => {
          const functionName = tc.calls.length > 1 ? tc.calls[1] : tc.calls[0];
          const functionArgs = tc.args.length > 1 ? tc.args[1] : tc.args[0];
          return {
            calls: [{
              function: functionName,
              args: functionArgs
            }]
          };
        })
      };
      
      console.log("Sending request:", requestData);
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
      
      if (err.response) {
        // Server responded with error status
        errorMessage = err.response.data?.detail || 
                      err.response.data?.error || 
                      err.response.data?.message ||
                      `HTTP ${err.response.status}: ${err.response.statusText}`;
      } else if (err.request) {
        // Request was made but no response received
        errorMessage = "No response from server. Please check if the backend is running.";
      } else {
        // Something else happened
        errorMessage = err.message || "Network error";
      }
      
      // Create a proper error response format for the Console
      const errorResponse = {
        ok: false,
        error: errorMessage,
        exit_code: -1,
        stderr: errorMessage,
        results: []
      };
      
      setOutput(JSON.stringify(errorResponse));
    } finally {
      setIsRunning(false);
    }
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
  }, [code, testcases, language]);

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
    };

    const handleMouseUp = () => {
      isResizing.current = false;
      document.body.style.cursor = 'default';
    };

    if (isResizing.current) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = 'col-resize';
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = 'default';
    };
  }, [isResizing.current]);

  return (
    <div className="h-screen w-screen bg-gray-900 text-white flex flex-col overflow-hidden">
      {/* Top Navigation Bar */}
      <div className="bg-gray-800 border-b border-gray-700 px-4 py-2 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center space-x-4">
          <h1 className="text-lg font-bold text-white">Code Playground</h1>
          <div className="flex items-center space-x-2">
            <span className="text-gray-400 text-sm">Language:</span>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="bg-gray-700 border border-gray-600 rounded px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="cpp">C++</option>
              <option value="python">Python</option>
              <option value="java">Java</option>
            </select>
          </div>
        </div>
        
        <div className="flex items-center space-x-3">
          <div className="text-sm text-gray-400">
            {isRunning ? "Running..." : "Ready"}
          </div>
          <button
            onClick={runCode}
            disabled={isRunning}
            className={`px-4 py-1 rounded font-medium transition-colors text-sm ${
              isRunning
                ? "bg-gray-600 text-gray-400 cursor-not-allowed"
                : "bg-green-600 hover:bg-green-700 text-white"
            }`}
          >
            {isRunning ? "Running..." : "Run Code"}
          </button>
        </div>
      </div>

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

        {/* Right: Testcases & Console - Flexible width */}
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
          </div>

          {/* Content */}
          <div className="flex-1 overflow-hidden">
            {activeTab === "testcases" ? (
              <TestCard 
                testcases={testcases} 
                setTestcases={setTestcases} 
              />
            ) : (
              <Console 
                output={output} 
                isRunning={isRunning}
                executionTime={executionTime}
                onClear={() => setOutput("")}
              />
            )}
          </div>
        </div>
      </div>

      {/* Bottom Status Bar */}
      <div className="bg-gray-800 border-t border-gray-700 px-4 py-1 flex items-center justify-between text-xs flex-shrink-0">
        <div className="flex items-center space-x-4">
          <span className="text-gray-400">
            Language: {language.toUpperCase()}
          </span>
          <span className="text-gray-400">
            Lines: {code.split('\n').length}
          </span>
          {executionTime && (
            <span className="text-green-400">
              Execution: {executionTime}ms
            </span>
          )}
        </div>
        <div className="text-gray-400">
          Ctrl+Enter to run code
        </div>
      </div>
    </div>
  );
}
