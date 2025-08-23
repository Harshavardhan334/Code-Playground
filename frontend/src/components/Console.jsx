import React from 'react';

export default function Console({ output, isRunning = false, executionTime = null, onClear = () => {} }) {
  // Parse the backend response
  const parseResponse = () => {
    if (!output) return null;
    
    try {
      const parsed = JSON.parse(output);
      console.log("Parsed response:", parsed); // Debug log for development
      
      return {
        type: 'json',
        data: parsed,
        // Backend health status
        isBackendHealthy: parsed.ok === true,
        // Overall execution status
        isSuccess: parsed.ok === true && parsed.exit_code === 0 && !parsed.stderr?.trim(),
        // Error detection
        hasCompilationError: parsed.exit_code !== 0,
        hasRuntimeError: parsed.stderr && parsed.stderr.trim() !== '',
        hasBackendError: parsed.ok === false,
        // Response data
        exitCode: parsed.exit_code,
        stderr: parsed.stderr || '',
        results: parsed.results || [],
        error: parsed.error || null,
        stdout: parsed.stdout || ''
      };
    } catch (parseError) {
      console.log("Failed to parse JSON, treating as string:", parseError);
      // Handle plain text output
      return {
        type: 'string',
        data: output,
        isBackendHealthy: true,
        isSuccess: !output.toLowerCase().includes('error'),
        hasCompilationError: false,
        hasRuntimeError: false,
        hasBackendError: false,
        exitCode: null,
        stderr: '',
        results: [],
        error: null,
        stdout: output
      };
    }
  };

  const response = parseResponse();

  // Status indicators
  const getStatusIcon = () => {
    if (isRunning) return '⏳';
    if (response?.hasBackendError) return '🚨';
    if (response?.hasCompilationError || response?.hasRuntimeError) return '✗';
    if (response?.isSuccess) return '✓';
    return '●';
  };

  const getStatusText = () => {
    if (isRunning) return 'Running...';
    if (response?.hasBackendError) return 'Backend Error';
    if (response?.hasCompilationError) return `Compilation Error (Exit: ${response.exitCode})`;
    if (response?.hasRuntimeError) return 'Runtime Error';
    if (response?.isSuccess) return 'Success';
    return 'Ready';
  };

  const getStatusColor = () => {
    if (isRunning) return 'bg-blue-600 text-white';
    if (response?.hasBackendError || response?.hasCompilationError || response?.hasRuntimeError) {
      return 'bg-red-600 text-white';
    }
    if (response?.isSuccess) return 'bg-green-600 text-white';
    return 'bg-gray-600 text-gray-300';
  };

  // Utility functions
  const copyToClipboard = () => {
    if (output) {
      navigator.clipboard.writeText(output);
    }
  };

  // Render different types of output
  const renderBackendError = () => (
    <div className="bg-red-900/20 border border-red-700 rounded-lg p-4">
      <div className="flex items-center space-x-2 mb-3">
        <span className="text-red-400 text-lg">🚨</span>
        <h3 className="text-red-400 font-semibold text-sm">Backend Error</h3>
      </div>
      <div className="text-red-300 text-sm">
        {response.data.error || 'An unexpected error occurred on the backend'}
      </div>
    </div>
  );

  const renderCompilationError = () => (
    <div className="bg-red-900/20 border border-red-700 rounded-lg p-4">
      <div className="flex items-center space-x-2 mb-3">
        <span className="text-red-400 text-lg">🔨</span>
        <h3 className="text-red-400 font-semibold text-sm">Compilation Error</h3>
        <span className="text-red-300 text-xs bg-red-800 px-2 py-1 rounded">
          Exit Code: {response.exitCode}
        </span>
      </div>
      {response.stderr && (
        <pre className="text-red-300 font-mono text-xs whitespace-pre-wrap overflow-x-auto bg-red-900/30 p-3 rounded border border-red-600">
          {response.stderr}
        </pre>
      )}
    </div>
  );

  const renderRuntimeError = () => (
    <div className="bg-red-900/20 border border-red-700 rounded-lg p-4">
      <div className="flex items-center space-x-2 mb-3">
        <span className="text-red-400 text-lg">💥</span>
        <h3 className="text-red-400 font-semibold text-sm">Runtime Error</h3>
      </div>
      <pre className="text-red-300 font-mono text-xs whitespace-pre-wrap overflow-x-auto bg-red-900/30 p-3 rounded border border-red-600">
        {response.stderr}
      </pre>
    </div>
  );

  const renderTestResults = () => {
    if (!response.results || response.results.length === 0) return null;

    const testResults = response.results.filter(r => r.case !== undefined);
    const passedTests = testResults.filter(r => r.ok);
    const failedTests = testResults.filter(r => !r.ok);

    return (
      <div className="space-y-3">
        {/* Summary */}
        <div className="bg-gray-800 border border-gray-600 rounded-lg p-3">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-gray-200 font-semibold text-sm">Test Results</h3>
            <div className="flex items-center space-x-3">
              <span className="text-green-400 text-xs">
                ✓ {passedTests.length} passed
              </span>
              {failedTests.length > 0 && (
                <span className="text-red-400 text-xs">
                  ✗ {failedTests.length} failed
                </span>
              )}
            </div>
          </div>
          <div className="text-gray-400 text-xs">
            Total: {testResults.length} test cases
            {response.exitCode !== null && ` • Exit Code: ${response.exitCode}`}
          </div>
        </div>

        {/* Individual test results */}
        {testResults.map((result, idx) => (
          <div
            key={idx}
            className={`border rounded-lg p-3 ${
              result.ok
                ? 'bg-green-900/20 border-green-700'
                : 'bg-red-900/20 border-red-700'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center space-x-2">
                <span className={`text-lg ${result.ok ? 'text-green-400' : 'text-red-400'}`}>
                  {result.ok ? '✓' : '✗'}
                </span>
                <span className="text-sm font-medium">
                  Test Case {result.case + 1}
                  {result.call !== undefined && ` - Call ${result.call + 1}`}
                </span>
              </div>
              <span className={`text-xs px-2 py-1 rounded font-medium ${
                result.ok 
                  ? 'bg-green-700 text-white' 
                  : 'bg-red-700 text-white'
              }`}>
                {result.ok ? 'PASS' : 'FAIL'}
              </span>
            </div>

            {result.ok ? (
              <div className="text-sm">
                <span className="text-green-400 font-medium">Result:</span>
                <div className="mt-1">
                  <code className="bg-green-900/30 px-2 py-1 rounded text-green-300">
                    {typeof result.result === 'object' 
                      ? JSON.stringify(result.result, null, 2)
                      : String(result.result)
                    }
                  </code>
                </div>
              </div>
            ) : (
              <div className="text-sm">
                <span className="text-red-400 font-medium">Error:</span>
                <div className="mt-1">
                  <code className="bg-red-900/30 px-2 py-1 rounded text-red-300">
                    {result.error || 'Unknown error'}
                  </code>
                </div>
                {result.trace && (
                  <details className="mt-2">
                    <summary className="text-red-300 cursor-pointer text-xs hover:text-red-200">
                      Show Traceback
                    </summary>
                    <pre className="text-red-300 font-mono text-xs whitespace-pre-wrap overflow-x-auto bg-red-900/30 p-2 rounded mt-2 border border-red-600">
                      {result.trace}
                    </pre>
                  </details>
                )}
              </div>
            )}
          </div>
        ))}

        {/* Warning for failures */}
        {failedTests.length > 0 && (
          <div className="bg-yellow-900/20 border border-yellow-700 rounded-lg p-3">
            <div className="flex items-center space-x-2">
              <span className="text-yellow-400 text-lg">⚠️</span>
              <span className="text-yellow-300 text-sm font-medium">
                {failedTests.length} test case{failedTests.length > 1 ? 's' : ''} failed. 
                Review the errors above to fix your code.
              </span>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderSuccessOutput = () => (
    <div className="bg-green-900/20 border border-green-700 rounded-lg p-4">
      <div className="flex items-center space-x-2 mb-3">
        <span className="text-green-400 text-lg">✓</span>
        <h3 className="text-green-400 font-semibold text-sm">Execution Successful</h3>
        {response.exitCode !== null && (
          <span className="text-green-300 text-xs bg-green-800 px-2 py-1 rounded">
            Exit: {response.exitCode}
          </span>
        )}
      </div>
      
      {/* Show stdout if available */}
      {response.stdout && response.stdout.trim() && (
        <div className="mb-3">
          <div className="text-green-300 font-medium text-xs mb-2">Standard Output:</div>
          <pre className="text-green-300 font-mono text-xs whitespace-pre-wrap overflow-x-auto bg-green-900/30 p-3 rounded border border-green-600">
            {response.stdout}
          </pre>
        </div>
      )}
      
      {/* Show test results */}
      {renderTestResults()}
      
      {/* Show message if no test results but execution was successful */}
      {(!response.results || response.results.length === 0) && !response.stdout && (
        <div className="text-green-300 text-sm">
          Code executed successfully with no output or test results.
        </div>
      )}
      
      {/* Show raw response data for debugging */}
      {process.env.NODE_ENV === 'development' && (
        <details className="mt-3">
          <summary className="text-green-300 cursor-pointer text-xs hover:text-green-200">
            Show Raw Response (Debug)
          </summary>
          <pre className="text-green-300 font-mono text-xs whitespace-pre-wrap overflow-x-auto bg-green-900/30 p-2 rounded mt-2 border border-green-600">
            {JSON.stringify(response.data, null, 2)}
          </pre>
        </details>
      )}
    </div>
  );

  const renderRawOutput = () => (
    <div className="bg-gray-800 border border-gray-600 rounded-lg p-4">
      <div className="text-gray-300 font-medium text-sm mb-3">Raw Output:</div>
      <pre className="text-gray-300 font-mono text-xs whitespace-pre-wrap overflow-x-auto bg-gray-900/30 p-3 rounded border border-gray-600">
        {typeof response.data === 'object' 
          ? JSON.stringify(response.data, null, 2)
          : response.data || output
        }
      </pre>
    </div>
  );

  // Main render function
  const renderContent = () => {
    if (!response) return null;

    // Backend errors take priority
    if (response.hasBackendError) {
      return renderBackendError();
    }

    // Compilation errors
    if (response.hasCompilationError) {
      return renderCompilationError();
    }

    // Runtime errors
    if (response.hasRuntimeError) {
      return renderRuntimeError();
    }

    // Success case
    if (response.isSuccess) {
      return renderSuccessOutput();
    }

    // Fallback to raw output
    return renderRawOutput();
  };

  return (
    <div className="bg-gray-800 text-white h-full flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-gray-700 flex-shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <span className="text-lg">{getStatusIcon()}</span>
            <h2 className="text-lg font-semibold">Console</h2>
            <span className={`text-xs px-3 py-1 rounded-full font-medium ${getStatusColor()}`}>
              {getStatusText()}
            </span>
            {executionTime && (
              <span className="text-xs text-gray-400 bg-gray-700 px-2 py-1 rounded">
                ⏱️ {executionTime}ms
              </span>
            )}
          </div>
          
        </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 p-4 overflow-auto">
        {/* Running indicator */}
        {isRunning && (
          <div className="flex items-center space-x-3 text-blue-400 mb-4 p-3 bg-blue-900/20 border border-blue-700 rounded-lg">
            <div className="w-3 h-3 bg-blue-400 rounded-full animate-pulse"></div>
            <span className="text-sm font-medium">Executing code...</span>
          </div>
        )}

        {/* Main content */}
        {output ? (
          <div className="space-y-4">
            {renderContent()}
          </div>
        ) : (
          <div className="text-center text-gray-500 py-12">
            <div className="text-4xl mb-3">●</div>
            <p className="text-lg font-medium mb-2">No output yet</p>
            <p className="text-sm">Run your code to see the results here</p>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="p-3 border-t border-gray-700 bg-gray-900/50 flex-shrink-0">
        <div className="text-xs text-gray-400">
          {output ? (
            <span>
              📊 Output: {output.length} characters
              {executionTime && ` • ⏱️ ${executionTime}ms`}
            </span>
          ) : (
            <span>🚀 Ready to execute code</span>
          )}
        </div>
      </div>
    </div>
  );
}
  