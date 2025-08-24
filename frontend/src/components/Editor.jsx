import Editor from "@monaco-editor/react";
import { useRef, useEffect, useCallback, useMemo } from "react";

export default function CodeEditor({ code, setCode, language = "cpp", breakpoints = {}, currentLine = null, onBreakpointsChange }) {
  const editorRef = useRef(null);
  const monacoRef = useRef(null);
  const decorationsRef = useRef([]);

  const getDefaultCode = (lang) => {
    switch (lang) {
      case "cpp":
        return `class Solution {
public:
    int add(int a, int b) { return a + b; }
    int subtract(int a, int b) { return a - b; }
    int multiply(int a, int b) { return a * b; }
    int divide(int a, int b) { return b == 0 ? 0 : a / b; }
};`;
      case "python":
        return `class Solution:
    def add(self, a: int, b: int) -> int: return a + b
    def subtract(self, a: int, b: int) -> int: return a - b
    def multiply(self, a: int, b: int) -> int: return a * b
    def divide(self, a: int, b: int) -> int: return 0 if b == 0 else a // b`;
      case "java":
        return `class Solution {
    public int add(int a, int b) { return a + b; }
    public int subtract(int a, int b) { return a - b; }
    public int multiply(int a, int b) { return a * b; }
    public int divide(int a, int b) { return b == 0 ? 0 : a / b; }
}`;
      default:
        return code;
    }
  };

  const getFileKey = useCallback(() => {
    switch (language) {
      case "python": return "user_code.py";
      case "cpp": return "solution.cpp";
      case "java": return "Solution.java";
      default: return "code";
    }
  }, [language]);

  const monacoLanguage = useMemo(() => {
    switch (language) {
      case "cpp": return "cpp";
      case "python": return "python";
      case "java": return "java";
      default: return "cpp";
    }
  }, [language]);

  const handleEditorDidMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;

    // Toggle breakpoint on gutter click
    editor.onMouseDown((e) => {
      if (e.target.type === monaco.editor.MouseTargetType.GUTTER_LINE_NUMBERS) {
        toggleBreakpoint(e.target.position.lineNumber);
      }
    });

    // Initial decorations
    updateDecorations();
  };

  const toggleBreakpoint = (lineNumber) => {
    if (!onBreakpointsChange) return;

    const fileKey = getFileKey();
    const newBreakpoints = { ...breakpoints };

    if (!newBreakpoints[fileKey]) newBreakpoints[fileKey] = [];

    const idx = newBreakpoints[fileKey].indexOf(lineNumber);
    if (idx === -1) newBreakpoints[fileKey].push(lineNumber);
    else newBreakpoints[fileKey].splice(idx, 1);

    newBreakpoints[fileKey]?.sort((a, b) => a - b);
    if (newBreakpoints[fileKey]?.length === 0) delete newBreakpoints[fileKey];

    onBreakpointsChange(newBreakpoints);
  };

  const updateDecorations = useCallback(() => {
    if (!editorRef.current || !monacoRef.current) return;
    const model = editorRef.current.getModel();
    if (!model) return;

    const fileKey = getFileKey();
    const breakpointDecorations = (breakpoints[fileKey] || []).map(line => ({
      range: new monacoRef.current.Range(line, 1, line, 1),
      options: {
        glyphMarginClassName: "breakpoint",
        glyphMarginHoverMessage: { value: `Breakpoint at line ${line}` }
      }
    }));

    const currentLineDecoration = currentLine ? [{
      range: new monacoRef.current.Range(currentLine, 1, currentLine, 1),
      options: { className: "current-line-highlight", isWholeLine: true }
    }] : [];

    decorationsRef.current = editorRef.current.deltaDecorations(
      decorationsRef.current,
      [...breakpointDecorations, ...currentLineDecoration]
    );
  }, [breakpoints, currentLine, getFileKey]);

  useEffect(() => {
    updateDecorations();
  }, [updateDecorations]);

  return (
    <div className="h-full w-full">
      <Editor
        height="100%"
        language={monacoLanguage}
        theme="vs-dark"
        value={code || getDefaultCode(language)}
        onChange={(value) => setCode(value || "")}
        onMount={handleEditorDidMount}
        options={{
          minimap: { enabled: false },
          fontSize: 14,
          lineNumbers: "on",
          glyphMargin: true,
          automaticLayout: true,
          wordWrap: "on",
          renderLineHighlight: "none",
        }}
      />
      <style jsx>{`
        :global(.breakpoint) {
          background-color: #ff6b6b !important;
          border-radius: 50% !important;
          width: 12px !important;
          height: 12px !important;
          margin: 2px !important;
        }
        :global(.current-line-highlight) {
          background-color: rgba(59, 130, 246, 0.3);
        }
      `}</style>
    </div>
  );
}
