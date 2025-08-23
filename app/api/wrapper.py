import json
from typing import List, Dict, Any

# ---- Python wrapper ----
def generate_python_wrapper(tests: List[Dict[str, Any]]) -> str:
    """
    Each test case:
        sol = Solution()
        for each call: getattr(sol, fn)(*args)
    Print JSON per call:
        {"case": i, "call": j, "ok": true, "result": ...}
    """
    lines = [
        "import json",
        "from solution import Solution",
    ]
    for i, t in enumerate(tests):
        lines.append(f"print(json.dumps({{'case': {i}, 'start': True}}))")
        lines.append("try:")
        lines.append("    sol = Solution()")
        for j, call in enumerate(t["calls"]):
            fn = call["function"]
            args = json.dumps(call["args"], ensure_ascii=False)
            lines += [
                "    try:",
                f"        res = getattr(sol, {json.dumps(fn)})(*{args})",
                f"        print(json.dumps({{'case': {i}, 'call': {j}, 'ok': True, 'result': res}}, ensure_ascii=False))",
                "    except Exception as e:",
                "        import traceback",
                f"        print(json.dumps({{'case': {i}, 'call': {j}, 'ok': False, 'error': str(e), 'trace': traceback.format_exc()}}, ensure_ascii=False))",
            ]
        lines += [
            "except Exception as e:",
            "    import traceback",
            f"    print(json.dumps({{'case': {i}, 'ok': False, 'error': str(e), 'trace': traceback.format_exc()}}, ensure_ascii=False))",
        ]
    return "\n".join(lines)

# ---- C++ wrapper ----
def _cpp_render_value(v) -> str:
    """Render Python value to C++ literal with full type support"""
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, int):
        return str(v)
    if isinstance(v, float):
        return str(v) + "f" if v != int(v) else str(v)
    if isinstance(v, str):
        # Escape special characters for C++ string literal
        escaped = v.replace('\\', '\\\\').replace('"', '\\"').replace('\n', '\\n').replace('\t', '\\t')
        return f'"{escaped}"'
    if isinstance(v, list):
        if not v:
            return "{}"
        # Check if it's a list of numbers (int/float)
        if all(isinstance(x, (int, float)) for x in v):
            if all(isinstance(x, int) for x in v):
                return "{" + ", ".join(str(x) for x in v) + "}"
            else:
                return "{" + ", ".join(str(x) + "f" if isinstance(x, float) and x != int(x) else str(x) for x in v) + "}"
        # Check if it's a list of strings
        elif all(isinstance(x, str) for x in v):
            return "{" + ", ".join(_cpp_render_value(x) for x in v) + "}"
        # Check if it's a list of booleans
        elif all(isinstance(x, bool) for x in v):
            return "{" + ", ".join("true" if x else "false" for x in v) + "}"
        # Check if it's a list of lists (nested arrays)
        elif all(isinstance(x, list) for x in v):
            return "{" + ", ".join(_cpp_render_value(x) for x in v) + "}"
        # Mixed types - use vector<variant> or fallback to string representation
        else:
            return "{" + ", ".join(_cpp_render_value(x) for x in v) + "}"
    # Fallback for other types
    return f'"{str(v)}"'

def _cpp_args(args) -> str:
    """Convert Python args to C++ function call arguments"""
    if isinstance(args, list):
        if len(args) == 0:
            return "()"
        elif len(args) == 1:
            return "(" + _cpp_render_value(args[0]) + ")"
        else:
            return "(" + ", ".join(_cpp_render_value(a) for a in args) + ")"
    return "(" + _cpp_render_value(args) + ")"

def _cpp_needs_variable(args) -> bool:
    """Check if arguments need to be stored in a variable to avoid temporary binding issues"""
    if isinstance(args, list):
        if len(args) == 1:
            arg = args[0]
            # Check if it's a nested list (2D array) that might be passed by reference
            if isinstance(arg, list) and len(arg) > 0 and isinstance(arg[0], list):
                return True
        # Check if any argument is a nested list
        for arg in args:
            if isinstance(arg, list) and len(arg) > 0 and isinstance(arg[0], list):
                return True
    return False

def _cpp_generate_variables(args, prefix="arg") -> tuple:
    """Generate variable declarations for complex arguments"""
    if not _cpp_needs_variable(args):
        return "", _cpp_args(args)
    
    if isinstance(args, list):
        if len(args) == 1:
            # Single argument that needs a variable
            arg = args[0]
            if isinstance(arg, list) and len(arg) > 0 and isinstance(arg[0], list):
                var_name = f"{prefix}_0"
                var_decl = f"    vector<vector<int>> {var_name} = {_cpp_render_value(arg)};"
                return var_decl, f"({var_name})"
        else:
            # Multiple arguments, check each one
            var_decls = []
            arg_list = []
            for i, arg in enumerate(args):
                if isinstance(arg, list) and len(arg) > 0 and isinstance(arg[0], list):
                    var_name = f"{prefix}_{i}"
                    var_decls.append(f"    vector<vector<int>> {var_name} = {_cpp_render_value(arg)};")
                    arg_list.append(var_name)
                else:
                    arg_list.append(_cpp_render_value(arg))
            if var_decls:
                return "\n".join(var_decls), "(" + ", ".join(arg_list) + ")"
    
    return "", _cpp_args(args)

def generate_cpp_wrapper(tests: List[Dict[str, Any]]) -> str:
    # We expect user to provide "solution.cpp" containing: class Solution { public: ... };
    # We include it and print JSON to stdout.
    body_lines = []
    for i, t in enumerate(tests):
        body_lines.append(f'  // Test case {i}')
        body_lines.append("  try {")
        body_lines.append("    Solution sol;")
        for j, call in enumerate(t["calls"]):
            fn = call["function"]
            args = call["args"]
            
            # Generate variable declarations if needed
            var_decls, arg_str = _cpp_generate_variables(args, f"arg_{i}_{j}")
            
            body_lines += [
                f"    try {{",
            ]
            
            # Add variable declarations if needed
            if var_decls:
                body_lines.append(var_decls)
            
            body_lines += [
                f"      auto __res = sol.{fn}{arg_str};",
                "      std::stringstream __ss; __ss << __res;",
                f'      std::cout << "{{\\\"case\\\":{i},\\\"call\\\":{j},\\\"ok\\\":true,\\\"result\\\":\\\"" << __ss.str() << "\\\"}}" << std::endl;',
                f"    }} catch (const std::exception &e) {{",
                f'      std::cout << "{{\\\"case\\\":{i},\\\"call\\\":{j},\\\"ok\\\":false,\\\"error\\\":\\\"" << e.what() << "\\\"}}" << std::endl;',
                f"    }}",
            ]
        body_lines += [
            "} catch (const std::exception &e) {",
            f'  std::cout << "{{\\\"case\\\":{i},\\\"ok\\\":false,\\\"error\\\":\\\"" << e.what() << "\\\"}}" << std::endl;',
            "}",
        ]

    return f"""#include <bits/stdc++.h>
#include "solution.cpp"
using namespace std;

int main() {{
  ios::sync_with_stdio(false);
  cin.tie(nullptr);
{chr(10).join(body_lines)}
  return 0;
}}
"""

# ---- Java wrapper ----
def _java_render_value(v) -> str:
    """Render Python value to Java literal with full type support"""
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, int):
        return str(v)
    if isinstance(v, float):
        return str(v) + "f" if v != int(v) else str(v)
    if isinstance(v, str):
        # Escape special characters for Java string literal
        escaped = v.replace('\\', '\\\\').replace('"', '\\"').replace('\n', '\\n').replace('\t', '\\t')
        return f'"{escaped}"'
    if isinstance(v, list):
        if not v:
            return "new int[0]"
        # Check if it's a list of numbers (int/float)
        if all(isinstance(x, (int, float)) for x in v):
            if all(isinstance(x, int) for x in v):
                return "new int[]{" + ", ".join(str(x) for x in v) + "}"
            else:
                return "new float[]{" + ", ".join(str(x) + "f" if isinstance(x, float) and x != int(x) else str(x) for x in v) + "}"
        # Check if it's a list of strings
        elif all(isinstance(x, str) for x in v):
            return "new String[]{" + ", ".join(_java_render_value(x) for x in v) + "}"
        # Check if it's a list of booleans
        elif all(isinstance(x, bool) for x in v):
            return "new boolean[]{" + ", ".join("true" if x else "false" for x in v) + "}"
        # Check if it's a list of lists (nested arrays)
        elif all(isinstance(x, list) for x in v):
            # For nested arrays, we need to determine the type
            if all(len(x) > 0 and all(isinstance(y, int) for y in x) for x in v):
                return "new int[][]{" + ", ".join(_java_render_value(x) for x in v) + "}"
            elif all(len(x) > 0 and all(isinstance(y, str) for y in x) for x in v):
                return "new String[][]{" + ", ".join(_java_render_value(x) for x in v) + "}"
            else:
                return "new Object[][]{" + ", ".join(_java_render_value(x) for x in v) + "}"
        # Mixed types - use Object array
        else:
            return "new Object[]{" + ", ".join(_java_render_value(x) for x in v) + "}"
    # Fallback for other types
    return f'"{str(v)}"'

def _java_args_from_json(args) -> str:
    """Convert Python args to Java function call arguments"""
    if isinstance(args, list):
        if len(args) == 0:
            return "()"
        elif len(args) == 1:
            return "(" + _java_render_value(args[0]) + ")"
        else:
            return "(" + ", ".join(_java_render_value(a) for a in args) + ")"
    return "(" + _java_render_value(args) + ")"

def generate_java_wrapper(tests: List[Dict[str, Any]]) -> str:
    # We expect user to provide "Solution.java" with class Solution { ... }
    # We use Gson to JSON-encode results
    calls_blocks = []
    for i, t in enumerate(tests):
        cb = [f'// Test case {i}',
              'try {',
              '  Solution sol = new Solution();']
        for j, call in enumerate(t["calls"]):
            fn = call["function"]
            args = _java_args_from_json(call["args"])
            cb += [
                "  try {",
                f"    Object __res = sol.{fn}{args};",
                f'    System.out.println("{{\\"case\\":{i},\\"call\\":{j},\\"ok\\":true,\\"result\\":" + gson.toJson(__res) + "}}");',
                "  } catch (Exception e) {",
                f'    System.out.println("{{\\"case\\":{i},\\"call\\":{j},\\"ok\\":false,\\"error\\":\\""+e.toString()+"\\"}}");',
                "  }",
            ]
        cb += [
            "} catch (Exception e) {",
            f'  System.out.println("{{\\"case\\":{i},\\"ok\\":false,\\"error\\":\\""+e.toString()+"\\"}}");',
            "}",
        ]
        calls_blocks.append("\n".join(cb))

    return f"""import com.google.gson.*;
import java.util.*;

public class Main {{
  static Gson gson = new Gson();
  public static void main(String[] args) {{
{indent_block(calls_blocks, 4)}
  }}
}}"""

def indent_block(lines_or_blocks, spaces: int) -> str:
    pad = " " * spaces
    joined = "\n".join(lines_or_blocks) if isinstance(lines_or_blocks, list) else str(lines_or_blocks)
    return "\n".join(pad + ln for ln in joined.splitlines())
