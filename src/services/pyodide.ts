declare global {
  interface Window {
    loadPyodide: (config?: any) => Promise<any>;
  }
}

export interface PyodideInterface {
  runPython: (code: string) => any;
  runPythonAsync: (code: string) => Promise<any>;
  globals: any;
  FS: any;
  loadPackage: (packages: string | string[]) => Promise<void>;
  isPyProxy: (obj: any) => boolean;
  toPy: (obj: any) => any;
}

class PyodideService {
  private pyodide: PyodideInterface | null = null;
  private loadingPromise: Promise<PyodideInterface> | null = null;

  async initialize(): Promise<PyodideInterface> {
    if (this.pyodide) {
      return this.pyodide;
    }

    if (this.loadingPromise) {
      return this.loadingPromise;
    }

    this.loadingPromise = this.loadPyodide();
    this.pyodide = await this.loadingPromise;
    return this.pyodide;
  }

  private async loadPyodide(): Promise<PyodideInterface> {
    try {
      const pyodide = await window.loadPyodide({
        indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.24.1/full/',
      });

      // Set up Python environment
      await pyodide.runPythonAsync(`
import sys
import io
import json
from contextlib import redirect_stdout, redirect_stderr

# Create a dictionary to store variables between cells
notebook_vars = {}

def capture_output(code):
    """Execute code and capture stdout/stderr"""
    stdout_buffer = io.StringIO()
    stderr_buffer = io.StringIO()
    
    try:
        with redirect_stdout(stdout_buffer), redirect_stderr(stderr_buffer):
            # Execute in the global namespace with notebook_vars
            exec(code, notebook_vars)
        
        stdout = stdout_buffer.getvalue()
        stderr = stderr_buffer.getvalue()
        
        # Get the last expression result if any
        try:
            # Try to evaluate the last line as an expression
            lines = code.strip().split('\\n')
            if lines:
                last_line = lines[-1].strip()
                if last_line and not any(last_line.startswith(kw) for kw in ['import', 'from', 'def', 'class', 'if', 'for', 'while', 'with', 'try']):
                    try:
                        result = eval(last_line, notebook_vars)
                        if result is not None:
                            stdout = (stdout + str(result)).strip()
                    except:
                        pass
        except:
            pass
        
        return {
            'success': True,
            'stdout': stdout,
            'stderr': stderr,
            'variables': {k: str(v) for k, v in notebook_vars.items() if not k.startswith('_')}
        }
    except Exception as e:
        return {
            'success': False,
            'stdout': stdout_buffer.getvalue(),
            'stderr': stderr_buffer.getvalue() + str(e),
            'error': str(e),
            'variables': {k: str(v) for k, v in notebook_vars.items() if not k.startswith('_')}
        }
      `);

      // Install commonly used packages
      await pyodide.loadPackage(['numpy', 'pandas', 'matplotlib']);

      return pyodide;
    } catch (error) {
      console.error('Failed to load Pyodide:', error);
      throw error;
    }
  }

  async executeCode(code: string, variables: Record<string, any> = {}): Promise<{
    success: boolean;
    stdout: string;
    stderr: string;
    error?: string;
    variables: Record<string, string>;
  }> {
    const pyodide = await this.initialize();

    try {
      // Inject variables into the Python namespace
      for (const [key, value] of Object.entries(variables)) {
        // Handle variable injection based on type
        if (typeof value === 'string') {
          await pyodide.runPythonAsync(`notebook_vars['${key}'] = '''${value.replace(/'/g, "\\'")}'''`);
        } else if (typeof value === 'number' || typeof value === 'boolean') {
          await pyodide.runPythonAsync(`notebook_vars['${key}'] = ${value}`);
        } else {
          // For complex types, use JSON
          await pyodide.runPythonAsync(`notebook_vars['${key}'] = json.loads('''${JSON.stringify(value)}''')`);
        }
      }

      // Execute the code and capture output
      const result = await pyodide.runPythonAsync(`
import json
result = capture_output('''${code.replace(/'/g, "\\'")}''')
json.dumps(result)
      `);

      return JSON.parse(result);
    } catch (error) {
      return {
        success: false,
        stdout: '',
        stderr: String(error),
        error: String(error),
        variables: {}
      };
    }
  }

  async installPackage(packageName: string): Promise<void> {
    const pyodide = await this.initialize();
    await pyodide.loadPackage(packageName);
  }

  isInitialized(): boolean {
    return this.pyodide !== null;
  }

  getLoadingStatus(): 'idle' | 'loading' | 'ready' | 'error' {
    if (this.pyodide) return 'ready';
    if (this.loadingPromise) return 'loading';
    return 'idle';
  }
}

export const pyodideService = new PyodideService();