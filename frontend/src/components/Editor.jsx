import Editor from "@monaco-editor/react";

export default function CodeEditor({ code, setCode, language = "cpp" }) {
  // Language-specific templates for simple add/subtract functions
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
};`;
      
      case "python":
        return `class Solution:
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
        return a ** b`;
      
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
}`;
      
      default:
        return code;
    }
  };

  // Get Monaco editor language
  const getMonacoLanguage = (lang) => {
    switch (lang) {
      case "cpp": return "cpp";
      case "python": return "python";
      case "java": return "java";
      default: return "cpp";
    }
  };

  return (
    <div className="h-full w-full">
      <Editor
        height="100%"
        language={getMonacoLanguage(language)}
        theme="vs-dark"
        value={code}
        onChange={(value) => setCode(value || "")}
        options={{
          minimap: { enabled: false },
          fontSize: 14,
          lineNumbers: "on",
          roundedSelection: false,
          scrollBeyondLastLine: false,
          automaticLayout: true,
          wordWrap: "on",
          folding: true,
          lineDecorationsWidth: 10,
          lineNumbersMinChars: 3,
          glyphMargin: false,
          foldingStrategy: "indentation",
          showFoldingControls: "always",
          selectOnLineNumbers: true,
          renderLineHighlight: "all",
          scrollbar: {
            vertical: "visible",
            horizontal: "visible",
            verticalScrollbarSize: 8,
            horizontalScrollbarSize: 8,
          },
          suggestOnTriggerCharacters: true,
          acceptSuggestionOnEnter: "on",
          tabCompletion: "on",
          wordBasedSuggestions: true,
          parameterHints: {
            enabled: true,
          },
          autoIndent: "full",
          formatOnPaste: true,
          formatOnType: true,
        }}
        onMount={(editor) => {
          // Focus the editor
          editor.focus();
        }}
      />
    </div>
  );
}
