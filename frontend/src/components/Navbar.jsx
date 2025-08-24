import React from 'react';

export default function Navbar({ language, setLanguage, isRunning, onRunCode, canRun = true }) {
  return (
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
        <div className="flex items-center space-x-2">
          <div className={`w-2 h-2 rounded-full ${isRunning ? 'bg-blue-400 animate-pulse' : 'bg-green-400'}`}></div>
          <div className="text-sm text-gray-400">
            {isRunning ? "Running..." : "Ready"}
          </div>
        </div>
        <button
          onClick={onRunCode}
          disabled={isRunning || !canRun}
          className={`px-4 py-1 rounded font-medium transition-colors text-sm ${
            isRunning || !canRun
              ? "bg-gray-600 text-gray-400 cursor-not-allowed"
              : "bg-green-600 hover:bg-green-700 text-white"
          }`}
          title={!canRun ? "Fix test case errors before running" : "Run your code"}
        >
          {isRunning ? "Running..." : "Run Code"}
        </button>
        <div className="text-xs text-gray-500">
          Ctrl+Enter
        </div>
      </div>
    </div>
  );
}
