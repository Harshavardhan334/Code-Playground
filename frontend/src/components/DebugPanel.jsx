// frontend/src/components/DebugPanel.jsx
import React, { useState, useEffect } from "react";

export default function DebugPanel({
  language,
  code,
  breakpoints = {},
  onMessage,
  onBreakpointsChange,
}) {
  const [ws, setWs] = useState(null);
  const [connected, setConnected] = useState(false);
    const [events, setEvents] = useState([]); // recent raw events for diagnostics
  const [currentLine, setCurrentLine] = useState(null);
  const [variables, setVariables] = useState([]);
  const [callStack, setCallStack] = useState([]);
  const [threads, setThreads] = useState([]);
  const [currentThread, setCurrentThread] = useState(1);
  const [logs, setLogs] = useState([]);
  const [mode, setMode] = useState("dap"); // 'dap' or 'jdb'
  const [jdbBuffer, setJdbBuffer] = useState([]);

  const appendEvent = (e) => {
    setEvents((s) => [...s, e]);

    if (e.type === "error") {
      const msg = e.message || e.detail || "Debug error";
      setLogs((prev) => [...prev, `Error: ${msg}`]);
      return;
    }

    if (e.type === "started") {
      if (e.mode) setMode(e.mode);
      return;
    }

  if (e.type === "dap_event") {
      const event = e.event;
      if (event.event === "stopped") {
        if (event.body && event.body.threadId) {
          setCurrentThread(event.body.threadId);
        }
        if (ws) {
          ws.send(
            JSON.stringify({
              type: "stackTrace",
              threadId:
                (event.body && event.body.threadId) || currentThread,
            })
          );
        }
      } else if (event.event === "output") {
        const out = (event.body?.output ?? "").trim();
        if (out) setLogs((prev) => [...prev, out]);
      } else if (event.event === "terminated" || event.event === "exited") {
  setLogs((prev) => [...prev, `Adapter ${event.event}`]);
  setConnected(false);
  try { if (ws) ws.close(); } catch (err) { console.debug("close ws err", err); }
      }
    } else if (e.type === "stackTrace_result") {
  const frames = e?.result?.body?.stackFrames || [];
      if (frames.length > 0) {
        setCallStack(frames);
        setCurrentLine(frames[0].line);
        // bubble up to parent so editor can highlight
        onMessage && onMessage({ type: "currentLine", line: frames[0].line });
        if (ws) {
          ws.send(
            JSON.stringify({ type: "scopes", frameId: frames[0].id })
          );
        }
      }
    } else if (e.type === "variables_result") {
      if (e.result?.body?.variables) {
        setVariables(e.result.body.variables);
      }
    } else if (e.type === "scopes_result") {
      const scopes = e?.result?.body?.scopes || [];
      if (scopes.length > 0 && ws) {
        const ref = scopes[0].variablesReference;
        if (ref) {
          ws.send(
            JSON.stringify({ type: "variables", variablesReference: ref })
          );
        }
      }
    } else if (e.type === "threads_result") {
      const ths = e?.result?.body?.threads || [];
      setThreads(ths);
      if (ths.length > 0) setCurrentThread(ths[0].id);
    } else if (e.type === "jdb_output") {
      setMode("jdb");
      setJdbBuffer((b) => [...b, e.text]);
    } else if (e.type === "setBreakpoints_result") {
      const bps = e?.result?.body?.breakpoints || [];
      const verified = bps.filter(b => b.verified).length;
      const total = bps.length;
      if (total > 0) setLogs((prev) => [...prev, `Breakpoints updated: ${verified}/${total} verified`]);
    }
  };

  function startDebug() {
  if (ws) return;

    const files = {};
    if (language === "python") {
      files["user_code.py"] = code;
      files["runner.py"] = generatePythonRunner();
    } else if (language === "cpp") {
      files["solution.cpp"] = code;
      files["main.cpp"] = generateCppRunner();
    } else if (language === "java") {
      files["Solution.java"] = code;
      files["Main.java"] = generateJavaRunner();
    }

  const socket = new WebSocket("ws://localhost:8000/debug/session");

    socket.onopen = () => {
      setConnected(true);
      setEvents([]);
      setLogs([]);
      setCurrentLine(null);
      setVariables([]);
      setCallStack([]);

      // Send start, but don't rely solely on initial breakpoints payload; we'll re-sync after ready
      socket.send(
        JSON.stringify({
          type: "start",
          language,
          files,
          breakpoints,
        })
      );
    };

    socket.onmessage = (ev) => {
      let data;
      try {
        data = JSON.parse(ev.data);
      } catch {
        data = { raw: ev.data };
      }
      appendEvent(data);
      if (onMessage) onMessage(data);
      // After we receive started or initialized, ensure all breakpoints are synced
      if ((data.type === "started") || (data.type === "dap_event" && data.event?.event === "initialized")) {
        for (const [file, lines] of Object.entries(breakpoints || {})) {
          try {
            socket.send(JSON.stringify({ type: "setBreakpoints", file, lines }));
          } catch (err) {
            console.debug("setBreakpoints sync error", err);
          }
        }
      }
    };

    socket.onclose = () => {
      setConnected(false);
      setWs(null);
      setCurrentLine(null);
    };

    socket.onerror = (error) => {
      console.error("WebSocket error:", error);
      setConnected(false);
      setWs(null);
    };

    setWs(socket);
  }

  function stopDebug() {
    if (!ws) return;
    ws.send(JSON.stringify({ type: "stop" }));
    ws.close();
    setWs(null);
    setConnected(false);
    setCurrentLine(null);
    setVariables([]);
    setCallStack([]);
    setThreads([]);
    setLogs([]);
    setJdbBuffer([]);
  }

  function sendCmd(type, payload = {}) {
    if (!ws) return;
    const cmd = { type, ...payload };
    if (
      type === "continue" ||
      type === "next" ||
      type === "stepIn" ||
      type === "stepOut"
    ) {
      cmd.threadId = currentThread;
    }
    ws.send(JSON.stringify(cmd));
  }

  function removeBreakpoint(file, line) {
    const newBreakpoints = { ...breakpoints };
    if (newBreakpoints[file]) {
      newBreakpoints[file] = newBreakpoints[file].filter((l) => l !== line);
      if (newBreakpoints[file].length === 0) delete newBreakpoints[file];
      if (onBreakpointsChange) onBreakpointsChange(newBreakpoints);
      if (ws && connected) {
        ws.send(
          JSON.stringify({
            type: "setBreakpoints",
            file,
            lines: newBreakpoints[file] || [],
          })
        );
      }
    }
  }

  // Cleanup
  useEffect(() => {
    return () => {
      try {
        if (ws && ws.readyState === WebSocket.OPEN)
          ws.send(JSON.stringify({ type: "stop" }));
      } catch (err) {
        console.debug("debug cleanup stop err", err);
      }
      try {
        if (ws) ws.close();
      } catch (err) {
        console.debug("debug cleanup close err", err);
      }
    };
  }, [ws]);

  // Re-sync breakpoints after (re)connect
  useEffect(() => {
    if (!connected || !ws) return;
    for (const [file, lines] of Object.entries(breakpoints || {})) {
      ws.send(JSON.stringify({ type: "setBreakpoints", file, lines }));
    }
  }, [connected, ws, breakpoints]);

  function sendJdb(text) {
    if (!ws) return;
    ws.send(JSON.stringify({ type: "jdb_cmd", text }));
  }

  return (
    <div className="bg-gray-900 text-white h-full flex flex-col">
      {/* Header + Controls */}
      <div className="p-3 border-b border-gray-700 bg-gray-800 flex-shrink-0 flex items-center gap-2">
        <h3 className="text-sm font-semibold text-blue-400 flex-1 flex items-center gap-2">
          <span>Debugger</span>
          <span className={`text-[10px] px-2 py-0.5 rounded ${connected ? "bg-green-700" : "bg-gray-700"}`}>
            {connected ? (mode === "dap" ? "DAP" : "JDB") : "Disconnected"}
          </span>
        </h3>
        <button
          className={`px-3 py-1.5 rounded text-xs font-medium ${
            connected ? "bg-red-600" : "bg-green-600"
          }`}
          onClick={connected ? stopDebug : startDebug}
        >
          {connected ? "Stop" : "Start"}
        </button>
        {connected && (
          <>
            <button
              className="px-2 py-1 bg-blue-600 rounded text-xs"
              onClick={() => sendCmd("continue")}
            >
              ▶ Continue
            </button>
            <button
              className="px-2 py-1 bg-blue-600 rounded text-xs"
              onClick={() => sendCmd("next")}
            >
              ↷ Step Over
            </button>
            <button
              className="px-2 py-1 bg-blue-600 rounded text-xs"
              onClick={() => sendCmd("stepIn")}
            >
              ↘ Step In
            </button>
            <button
              className="px-2 py-1 bg-blue-600 rounded text-xs"
              onClick={() => sendCmd("stepOut")}
            >
              ↖ Step Out
            </button>
          </>
        )}
      </div>

      {/* Info */}
  <div className="flex-1 overflow-auto p-3 space-y-4">
        {currentLine && (
          <div className="bg-blue-900/20 border border-blue-700 rounded p-2 text-xs">
            <strong>Paused at line {currentLine}</strong>
          </div>
        )}

        {variables.length > 0 && (
          <div className="bg-gray-800 rounded p-2 text-xs">
            <strong>Variables</strong>
            {variables.map((v, i) => (
              <div key={i}>
                <span className="text-green-400">{v.name}</span>: {v.value}
              </div>
            ))}
          </div>
        )}

        {callStack.length > 0 && (
          <div className="bg-gray-800 rounded p-2 text-xs">
            <strong>Call Stack</strong>
            {callStack.map((f, i) => (
              <div key={i}>
                {f.name} (line {f.line})
              </div>
            ))}
          </div>
        )}

        <div className="bg-gray-800 rounded p-2 text-xs">
          <strong>Breakpoints</strong>
          {Object.entries(breakpoints).map(([file, lines]) =>
            lines.map((line) => (
              <div key={`${file}-${line}`} className="flex justify-between">
                <span>
                  📍 {file}:{line}
                </span>
                <button
                  onClick={() => removeBreakpoint(file, line)}
                  className="text-red-400 hover:text-red-300"
                >
                  ×
                </button>
              </div>
            ))
          )}
          {Object.keys(breakpoints).length === 0 && (
            <div className="text-gray-500">No breakpoints set</div>
          )}
        </div>

        <div className="bg-gray-800 rounded p-2 text-xs">
          <strong>Logs</strong>
          {logs.length === 0 ? (
            <div className="text-gray-500">No logs yet</div>
          ) : (
            logs.map((l, i) => <div key={i}>{l}</div>)
          )}
        </div>

        {/* Threads */}
        {mode === "dap" && (
          <div className="bg-gray-800 rounded p-2 text-xs">
            <strong>Threads</strong>
            {threads.length === 0 ? (
              <div className="text-gray-500">No threads</div>
            ) : (
              threads.map((t) => (
                <div key={t.id} className="flex items-center gap-2">
                  <input
                    type="radio"
                    checked={currentThread === t.id}
                    onChange={() => setCurrentThread(t.id)}
                  />
                    <span>#{t.id} {t.name}</span>
                </div>
              ))
            )}
            {connected && (
              <button className="mt-2 px-2 py-1 bg-gray-700 rounded" onClick={() => sendCmd("threads")}>
                Refresh Threads
              </button>
            )}
          </div>
        )}

        {/* JDB console */}
        {mode === "jdb" && (
          <div className="bg-gray-800 rounded p-2 text-xs space-y-2">
            <strong>jdb Console</strong>
            <pre className="bg-black/30 p-2 rounded max-h-40 overflow-auto border border-gray-700 whitespace-pre-wrap">
              {jdbBuffer.join("")}
            </pre>
            <form onSubmit={(e) => { e.preventDefault(); const val = e.target.elements.jdb.value; if (val) { sendJdb(val); e.target.reset(); } }}>
              <input name="jdb" className="w-full bg-gray-900 border border-gray-700 rounded p-1" placeholder="jdb command..." />
            </form>
          </div>
        )}

        {/* Recent events (dev) */}
        {events.length > 0 && (
          <details className="bg-gray-800 rounded p-2 text-xs">
            <summary>Recent events ({events.length})</summary>
            <pre className="bg-black/30 p-2 rounded overflow-auto border border-gray-700 whitespace-pre-wrap text-[10px]">
              {events.slice(-50).map((e) => JSON.stringify(e)).join("\n")}
            </pre>
          </details>
        )}
      </div>
    </div>
  );
}

function generatePythonRunner() {
  return `from user_code import Solution
def main():
    sol = Solution()
    res = sol.add(5,3)
    print("Result:", res)
if __name__ == "__main__":
    main()`;
}

function generateCppRunner() {
  return `#include <iostream>
#include "solution.cpp"
int main() {
  Solution sol;
  int res = sol.add(5,3);
  std::cout << "Result: " << res << std::endl;
  return 0;
}`;
}

function generateJavaRunner() {
  return `public class Main {
  public static void main(String[] args) {
    Solution sol = new Solution();
    int res = sol.add(5,3);
    System.out.println("Result: " + res);
  }
}`;
}
