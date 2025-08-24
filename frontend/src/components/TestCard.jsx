import { useState } from "react";

export default function TestCard({ testcases, setTestcases }) {
  const [active, setActive] = useState(0);

  const updateArg = (index, value) => {
    const updated = [...testcases];
    updated[index].rawArgs = value;
    try {
      updated[index].args = JSON.parse(value);
      // Clear any previous error state
      updated[index].argError = null;
    } catch (error) {
      // Set error state for invalid JSON
      updated[index].argError = "Invalid JSON format";
    }
    setTestcases(updated);
  };

  const addTestCase = () => {
    const newTestCase = {
      calls: ["add"],
      args: [[1, 2]],
      rawCalls: JSON.stringify(["add"], null, 2),
      rawArgs: JSON.stringify([[1, 2]], null, 2),
    };
    setTestcases([...testcases, newTestCase]);
    setActive(testcases.length);
  };

  const removeTestCase = (index) => {
    if (testcases.length > 1) {
      const updated = testcases.filter((_, i) => i !== index);
      setTestcases(updated);
      if (active >= updated.length) {
        setActive(updated.length - 1);
      }
    }
  };

  const updateCalls = (index, value) => {
    const updated = [...testcases];
    updated[index].rawCalls = value;
    try {
      updated[index].calls = JSON.parse(value);
      // Clear any previous error state
      updated[index].callError = null;
    } catch (error) {
      // Set error state for invalid JSON
      updated[index].callError = "Invalid JSON format";
    }
    setTestcases(updated);
  };

  return (
    <div className="bg-gray-900 text-white h-full flex flex-col rounded-xl shadow-lg border border-gray-700">
      {/* Header */}
      <div className="p-4 border-b border-gray-700 flex-shrink-0 bg-gray-800 rounded-t-xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <h2 className="text-base font-semibold tracking-wide text-blue-400">
              Test Cases
            </h2>
            <span className="text-xs text-gray-400">
              {testcases.length} case{testcases.length !== 1 ? 's' : ''}
            </span>
          </div>
          <button
            onClick={addTestCase}
            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 rounded-lg text-xs font-medium transition-all shadow-sm hover:shadow-md"
          >
            + Add Case
          </button>
        </div>
      </div>

      {/* Tabs */}
<div className="flex border-b border-gray-700 overflow-x-auto flex-shrink-0 bg-gray-800/60 px-2">
  {testcases.map((_, idx) => (
    <div key={idx} className="relative mr-2">
      <button
        onClick={() => setActive(idx)}
        className={`px-5 py-2 text-xs font-medium rounded-t-md transition-all duration-200 whitespace-nowrap relative shadow-sm
          ${
            idx === active
              ? "bg-gradient-to-r from-blue-600 to-blue-500 text-white shadow-md"
              : "bg-gray-700 hover:bg-gray-600 text-gray-300 hover:text-white"
          }`}
      >
        <span className="pr-4">Case {idx + 1}</span>
        {testcases.length > 1 && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              removeTestCase(idx);
            }}
            className="absolute top-0 right-0 w-5 h-5 bg-transparent hover:bg-red-500/80 
             text-white text-xs rounded-full flex items-center justify-center 
             transition-all duration-200 ease-in-out shadow hover:scale-110"
            title="Remove test case"
          >
            ×
          </button>
        )}
      </button>
    </div>
  ))}
</div>

      {/* Active Testcase Content */}
      <div className="flex-1 p-4 overflow-auto bg-gray-950">
        {testcases.length > 0 && (
          <div className="space-y-5">
            {/* Function Calls */}
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-2 tracking-wide">
                Function to Call:
              </label>
              <textarea
                value={testcases[active].rawCalls}
                onChange={(e) => updateCalls(active, e.target.value)}
                className="w-full h-16 bg-gray-900 text-blue-300 p-3 rounded-lg border border-gray-600 font-mono text-xs resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-inner"
                placeholder='["add"]'
              />
              <p className="text-xs text-gray-500 mt-1">
                Format: <span className="italic">["functionName"]</span>
              </p>
              {testcases[active].callError && (
                <p className="text-xs text-red-400 mt-1">
                  ⚠️ {testcases[active].callError}
                </p>
              )}
            </div>

            {/* Arguments */}
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-2 tracking-wide">
                Arguments:
              </label>
              <textarea
                value={testcases[active].rawArgs}
                onChange={(e) => updateArg(active, e.target.value)}
                className="w-full h-24 bg-gray-900 text-green-300 p-3 rounded-lg border border-gray-600 font-mono text-xs resize-none focus:outline-none focus:ring-2 focus:ring-green-500 shadow-inner"
                placeholder='[[5, 3]]'
              />
              <p className="text-xs text-gray-500 mt-1">
                Format: <span className="italic">[[function_args]]</span>
              </p>
              {testcases[active].argError && (
                <p className="text-xs text-red-400 mt-1">
                  ⚠️ {testcases[active].argError}
                </p>
              )}
            </div>
          </div>
        )}
        
        {/* Validation Summary */}
        {testcases.length > 0 && (
          <div className="p-3 border-t border-gray-700 bg-gray-800/60">
            <div className="flex items-center justify-between text-xs">
              <span className="text-gray-400">
                {testcases.filter(tc => !tc.callError && !tc.argError).length} of {testcases.length} cases valid
              </span>
              {testcases.some(tc => tc.callError || tc.argError) && (
                <span className="text-yellow-400">
                  ⚠️ Some test cases have errors
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
