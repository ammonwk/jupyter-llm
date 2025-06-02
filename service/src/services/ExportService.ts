import puppeteer from 'puppeteer';
import * as csvWriter from 'csv-writer';
import { NotebookData } from '../types';
import path from 'path';
import fs from 'fs-extra';

export type ExportFormat = 'json' | 'pdf' | 'csv' | 'ipynb';

export interface ExportOptions {
  format: ExportFormat;
  includeOutputs?: boolean;
  includeVariables?: boolean;
  title?: string;
}

export class ExportService {
  private static async ensureExportDir(): Promise<string> {
    const exportDir = path.join(process.cwd(), 'exports');
    await fs.ensureDir(exportDir);
    return exportDir;
  }

  static async exportNotebook(
    notebook: NotebookData,
    options: ExportOptions
  ): Promise<{ filePath: string; fileName: string; mimeType: string }> {
    const exportDir = await this.ensureExportDir();
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const baseName = `${notebook.name.replace(/[^a-zA-Z0-9]/g, '_')}_${timestamp}`;

    switch (options.format) {
      case 'json':
        return await this.exportToJSON(notebook, exportDir, baseName, options);
      case 'pdf':
        return await this.exportToPDF(notebook, exportDir, baseName, options);
      case 'csv':
        return await this.exportToCSV(notebook, exportDir, baseName, options);
      case 'ipynb':
        return await this.exportToIPYNB(notebook, exportDir, baseName, options);
      default:
        throw new Error(`Unsupported export format: ${options.format}`);
    }
  }

  private static async exportToJSON(
    notebook: NotebookData,
    exportDir: string,
    baseName: string,
    options: ExportOptions
  ): Promise<{ filePath: string; fileName: string; mimeType: string }> {
    const fileName = `${baseName}.json`;
    const filePath = path.join(exportDir, fileName);

    // Create a clean export object
    const exportData = {
      metadata: {
        name: notebook.name,
        description: notebook.description,
        exportedAt: new Date().toISOString(),
        exportOptions: options,
        originalId: notebook.id,
        createdAt: new Date(notebook.createdAt).toISOString(),
        updatedAt: new Date(notebook.updatedAt).toISOString(),
        ...notebook.metadata
      },
      cells: notebook.cells.map(cell => ({
        id: cell.id,
        type: cell.type,
        content: cell.content,
        executionCount: cell.executionCount,
        position: cell.position,
        createdAt: new Date(cell.createdAt).toISOString(),
        updatedAt: new Date(cell.updatedAt).toISOString(),
        metadata: cell.metadata,
        ...(options.includeOutputs !== false && { outputs: cell.outputs })
      })),
      ...(options.includeVariables !== false && { variables: notebook.variables })
    };

    await fs.writeJSON(filePath, exportData, { spaces: 2 });

    return {
      filePath,
      fileName,
      mimeType: 'application/json'
    };
  }

  private static async exportToPDF(
    notebook: NotebookData,
    exportDir: string,
    baseName: string,
    options: ExportOptions
  ): Promise<{ filePath: string; fileName: string; mimeType: string }> {
    const fileName = `${baseName}.pdf`;
    const filePath = path.join(exportDir, fileName);

    // Launch puppeteer
    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });

    try {
      const page = await browser.newPage();

      // Generate HTML content
      const htmlContent = this.generateHTML(notebook, options);

      // Set content and generate PDF
      await page.setContent(htmlContent, { waitUntil: 'networkidle0' });
      
      await page.pdf({
        path: filePath,
        format: 'A4',
        printBackground: true,
        margin: {
          top: '1in',
          right: '1in',
          bottom: '1in',
          left: '1in'
        }
      });

      return {
        filePath,
        fileName,
        mimeType: 'application/pdf'
      };
    } finally {
      await browser.close();
    }
  }

  private static async exportToCSV(
    notebook: NotebookData,
    exportDir: string,
    baseName: string,
    options: ExportOptions
  ): Promise<{ filePath: string; fileName: string; mimeType: string }> {
    const fileName = `${baseName}.csv`;
    const filePath = path.join(exportDir, fileName);

    // Prepare CSV headers
    const headers = [
      { id: 'cellId', title: 'Cell ID' },
      { id: 'type', title: 'Type' },
      { id: 'content', title: 'Content' },
      { id: 'position', title: 'Position' },
      { id: 'executionCount', title: 'Execution Count' },
      { id: 'createdAt', title: 'Created At' },
      { id: 'updatedAt', title: 'Updated At' }
    ];

    if (options.includeOutputs !== false) {
      headers.push({ id: 'outputs', title: 'Outputs' });
    }

    // Prepare CSV data
    const records = notebook.cells.map(cell => {
      const record: any = {
        cellId: cell.id,
        type: cell.type,
        content: cell.content.replace(/\n/g, '\\n'), // Escape newlines
        position: cell.position,
        executionCount: cell.executionCount || '',
        createdAt: new Date(cell.createdAt).toISOString(),
        updatedAt: new Date(cell.updatedAt).toISOString()
      };

      if (options.includeOutputs !== false) {
        record.outputs = cell.outputs.map(output => 
          `[${output.type}] ${output.content.replace(/\n/g, '\\n')}`
        ).join(' | ');
      }

      return record;
    });

    // Add variables as additional rows if requested
    if (options.includeVariables !== false && notebook.variables.length > 0) {
      notebook.variables.forEach(variable => {
        records.push({
          cellId: variable.cellId,
          type: 'variable',
          content: `${variable.name} = ${JSON.stringify(variable.value)}`,
          position: '',
          executionCount: '',
          createdAt: '',
          updatedAt: '',
          ...(options.includeOutputs !== false && { outputs: '' })
        });
      });
    }

    // Write CSV file
    const writer = csvWriter.createObjectCsvWriter({
      path: filePath,
      header: headers
    });

    await writer.writeRecords(records);

    return {
      filePath,
      fileName,
      mimeType: 'text/csv'
    };
  }

  private static generateHTML(notebook: NotebookData, options: ExportOptions): string {
    const title = options.title || notebook.name;
    const includeOutputs = options.includeOutputs !== false;
    const includeVariables = options.includeVariables !== false;

    const cellsHtml = notebook.cells.map(cell => {
      let cellHtml = `
        <div class="cell cell-${cell.type}">
          <div class="cell-header">
            <span class="cell-type">${cell.type.toUpperCase()}</span>
            <span class="cell-count">[${cell.executionCount || ''}]</span>
          </div>
          <div class="cell-content">
            <pre><code>${this.escapeHtml(cell.content)}</code></pre>
          </div>
      `;

      if (includeOutputs && cell.outputs.length > 0) {
        cellHtml += `
          <div class="cell-outputs">
            ${cell.outputs.map(output => `
              <div class="output output-${output.type}">
                <div class="output-label">${output.type}:</div>
                <pre class="output-content">${this.escapeHtml(output.content)}</pre>
              </div>
            `).join('')}
          </div>
        `;
      }

      cellHtml += '</div>';
      return cellHtml;
    }).join('');

    const variablesHtml = includeVariables && notebook.variables.length > 0 ? `
      <div class="variables-section">
        <h2>Variables</h2>
        <table class="variables-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Value</th>
              <th>Cell ID</th>
            </tr>
          </thead>
          <tbody>
            ${notebook.variables.map(variable => `
              <tr>
                <td><code>${this.escapeHtml(variable.name)}</code></td>
                <td><code>${this.escapeHtml(JSON.stringify(variable.value))}</code></td>
                <td>${variable.cellId}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    ` : '';

    return `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${this.escapeHtml(title)}</title>
        <style>
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            line-height: 1.6;
            color: #333;
            max-width: 800px;
            margin: 0 auto;
            padding: 20px;
            background: white;
          }
          .header {
            border-bottom: 2px solid #eee;
            padding-bottom: 20px;
            margin-bottom: 30px;
          }
          .header h1 {
            margin: 0;
            color: #2563eb;
          }
          .header .metadata {
            color: #666;
            font-size: 14px;
            margin-top: 10px;
          }
          .cell {
            margin-bottom: 30px;
            border: 1px solid #e5e7eb;
            border-radius: 8px;
            overflow: hidden;
          }
          .cell-header {
            background: #f9fafb;
            padding: 10px 15px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 1px solid #e5e7eb;
          }
          .cell-type {
            font-weight: bold;
            text-transform: uppercase;
            font-size: 12px;
          }
          .cell-prompt .cell-type { color: #059669; }
          .cell-markdown .cell-type { color: #7c3aed; }
          .cell-code .cell-type { color: #dc2626; }
          .cell-count {
            font-family: 'Courier New', monospace;
            color: #666;
          }
          .cell-content {
            padding: 15px;
          }
          .cell-content pre {
            margin: 0;
            background: #f8fafc;
            padding: 15px;
            border-radius: 6px;
            overflow-x: auto;
          }
          .cell-content code {
            font-family: 'SF Mono', 'Monaco', 'Inconsolata', 'Fira Code', monospace;
            font-size: 14px;
          }
          .cell-outputs {
            border-top: 1px solid #e5e7eb;
            background: #fafbfc;
          }
          .output {
            padding: 10px 15px;
            border-bottom: 1px solid #e5e7eb;
          }
          .output:last-child {
            border-bottom: none;
          }
          .output-label {
            font-weight: bold;
            font-size: 12px;
            text-transform: uppercase;
            margin-bottom: 5px;
          }
          .output-result .output-label { color: #059669; }
          .output-error .output-label { color: #dc2626; }
          .output-stream .output-label { color: #7c3aed; }
          .output-content {
            margin: 0;
            font-family: 'SF Mono', 'Monaco', 'Inconsolata', 'Fira Code', monospace;
            font-size: 13px;
            background: white;
            padding: 10px;
            border-radius: 4px;
            border-left: 3px solid #e5e7eb;
          }
          .variables-section {
            margin-top: 40px;
            padding-top: 20px;
            border-top: 2px solid #eee;
          }
          .variables-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 15px;
          }
          .variables-table th,
          .variables-table td {
            padding: 10px;
            border: 1px solid #e5e7eb;
            text-align: left;
          }
          .variables-table th {
            background: #f9fafb;
            font-weight: bold;
          }
          .variables-table code {
            background: #f3f4f6;
            padding: 2px 4px;
            border-radius: 3px;
            font-family: 'SF Mono', 'Monaco', 'Inconsolata', 'Fira Code', monospace;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>${this.escapeHtml(title)}</h1>
          <div class="metadata">
            ${notebook.description ? `<div><strong>Description:</strong> ${this.escapeHtml(notebook.description)}</div>` : ''}
            <div><strong>Exported:</strong> ${new Date().toLocaleString()}</div>
            <div><strong>Cells:</strong> ${notebook.cells.length}</div>
            ${notebook.variables.length > 0 ? `<div><strong>Variables:</strong> ${notebook.variables.length}</div>` : ''}
          </div>
        </div>
        
        <div class="cells">
          ${cellsHtml}
        </div>
        
        ${variablesHtml}
      </body>
      </html>
    `;
  }

  private static async exportToIPYNB(
    notebook: NotebookData,
    exportDir: string,
    baseName: string,
    options: ExportOptions
  ): Promise<{ filePath: string; fileName: string; mimeType: string }> {
    const fileName = `${baseName}.ipynb`;
    const filePath = path.join(exportDir, fileName);

    const includeOutputs = options.includeOutputs !== false;
    
    // Convert cells to Jupyter notebook format
    const jupyterCells = notebook.cells.map((cell, index) => {
      const jupyterCell: any = {
        cell_type: cell.type === 'prompt' ? 'code' : cell.type === 'markdown' ? 'markdown' : 'code',
        metadata: {},
        source: []
      };

      if (cell.type === 'prompt') {
        // Convert prompt cell to Python code using OpenAI/OpenRouter
        const pythonCode = this.convertPromptToPython(cell.content, cell.id, notebook);
        jupyterCell.source = pythonCode.split('\n').map(line => line + '\n');
        jupyterCell.execution_count = cell.executionCount;
        
        if (includeOutputs && cell.outputs.length > 0) {
          jupyterCell.outputs = cell.outputs.map(output => ({
            output_type: output.type === 'result' ? 'execute_result' : 'stream',
            name: output.type === 'stream' ? 'stdout' : undefined,
            text: output.content.split('\n').map(line => line + '\n'),
            execution_count: cell.executionCount,
            data: output.type === 'result' ? {
              'text/plain': [output.content]
            } : undefined
          }));
        } else {
          jupyterCell.outputs = [];
        }
      } else if (cell.type === 'markdown') {
        jupyterCell.source = cell.content.split('\n').map(line => line + '\n');
      } else {
        // code cell - keep as is
        jupyterCell.source = cell.content.split('\n').map(line => line + '\n');
        jupyterCell.execution_count = cell.executionCount;
        jupyterCell.outputs = [];
      }

      return jupyterCell;
    });

    // Add setup cell at the beginning with required imports
    const setupCell = {
      cell_type: 'code',
      execution_count: null,
      metadata: {},
      outputs: [],
      source: [
        '# Setup for converted prompt engineering notebook\n',
        'import openai\n',
        'import os\n',
        'import json\n',
        'from typing import Dict, Any\n',
        '\n',
        '# Configure your API key\n',
        '# Option 1: Set environment variable OPENAI_API_KEY\n',
        '# Option 2: Set environment variable OPENROUTER_API_KEY for OpenRouter\n',
        '# Option 3: Uncomment and set directly (not recommended for production)\n',
        '# openai.api_key = "your-api-key-here"\n',
        '\n',
        '# For OpenRouter API\n',
        'if os.getenv("OPENROUTER_API_KEY"):\n',
        '    openai.api_key = os.getenv("OPENROUTER_API_KEY")\n',
        '    openai.api_base = "https://openrouter.ai/api/v1"\n',
        'elif os.getenv("OPENAI_API_KEY"):\n',
        '    openai.api_key = os.getenv("OPENAI_API_KEY")\n',
        '\n',
        '# Variables to store outputs between cells\n',
        'variables = {}\n',
        '\n',
        'def call_llm(prompt: str, model: str = "gpt-3.5-turbo", **kwargs) -> str:\n',
        '    """Make a call to the LLM and return the response"""\n',
        '    try:\n',
        '        response = openai.ChatCompletion.create(\n',
        '            model=model,\n',
        '            messages=[{"role": "user", "content": prompt}],\n',
        '            **kwargs\n',
        '        )\n',
        '        return response.choices[0].message.content\n',
        '    except Exception as e:\n',
        '        print(f"Error calling LLM: {e}")\n',
        '        return f"Error: {e}"\n',
        '\n',
        'def substitute_variables(text: str, variables: Dict[str, Any]) -> str:\n',
        '    """Replace {{variable_name}} patterns with actual values"""\n',
        '    result = text\n',
        '    for var_name, var_value in variables.items():\n',
        '        pattern = "{{" + var_name + "}}"\n',
        '        result = result.replace(pattern, str(var_value))\n',
        '    return result\n',
        '\n'
      ]
    };

    jupyterCells.unshift(setupCell);

    // Create Jupyter notebook structure
    const jupyterNotebook = {
      cells: jupyterCells,
      metadata: {
        kernelspec: {
          display_name: 'Python 3',
          language: 'python',
          name: 'python3'
        },
        language_info: {
          codemirror_mode: {
            name: 'ipython',
            version: 3
          },
          file_extension: '.py',
          mimetype: 'text/x-python',
          name: 'python',
          nbconvert_exporter: 'python',
          pygments_lexer: 'ipython3',
          version: '3.8.0'
        },
        title: options.title || notebook.name,
        description: notebook.description || 'Converted from Jupyter-LLM notebook'
      },
      nbformat: 4,
      nbformat_minor: 4
    };

    await fs.writeJSON(filePath, jupyterNotebook, { spaces: 2 });

    return {
      filePath,
      fileName,
      mimeType: 'application/x-ipynb+json'
    };
  }

  private static convertPromptToPython(content: string, cellId: string, notebook: NotebookData): string {
    // Extract variable references from the prompt
    const variablePattern = /\{\{([^}]+)\}\}/g;
    const variables = [];
    let match;
    
    while ((match = variablePattern.exec(content)) !== null) {
      variables.push(match[1]);
    }

    // Generate Python code
    let pythonCode = `# Cell ${cellId}\n`;
    pythonCode += `# Original prompt with variable substitution\n\n`;
    
    pythonCode += `prompt_template = """${content.replace(/"/g, '\\"')}"""\n\n`;
    
    if (variables.length > 0) {
      pythonCode += `# Substitute variables in the prompt\n`;
      pythonCode += `prompt = substitute_variables(prompt_template, variables)\n\n`;
    } else {
      pythonCode += `prompt = prompt_template\n\n`;
    }

    pythonCode += `# Make LLM call\n`;
    pythonCode += `response = call_llm(prompt)\n\n`;
    
    pythonCode += `# Store result for use in subsequent cells\n`;
    pythonCode += `variables['output_${cellId}'] = response\n`;
    pythonCode += `variables['${cellId}'] = response  # Alternative reference\n\n`;
    
    pythonCode += `print("Response:")\n`;
    pythonCode += `print(response)\n`;

    return pythonCode;
  }

  private static escapeHtml(text: string): string {
    const div = { innerHTML: '' } as any;
    div.textContent = text;
    return div.innerHTML;
  }
}