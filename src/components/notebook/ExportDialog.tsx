import React, { useState } from 'react';
import { Download, FileText, File, Table, X, Check, Code } from 'lucide-react';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';

export type ExportFormat = 'json' | 'pdf' | 'csv' | 'ipynb';

interface ExportOptions {
  format: ExportFormat;
  includeOutputs: boolean;
  includeVariables: boolean;
  title?: string;
}

interface ExportDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onExport: (options: ExportOptions) => void;
  notebookName: string;
  isExporting?: boolean;
}

export const ExportDialog: React.FC<ExportDialogProps> = ({
  isOpen,
  onClose,
  onExport,
  notebookName,
  isExporting = false
}) => {
  const [selectedFormat, setSelectedFormat] = useState<ExportFormat>('json');
  const [includeOutputs, setIncludeOutputs] = useState(true);
  const [includeVariables, setIncludeVariables] = useState(true);
  const [customTitle, setCustomTitle] = useState('');

  const handleExport = () => {
    onExport({
      format: selectedFormat,
      includeOutputs,
      includeVariables,
      title: customTitle.trim() || undefined
    });
  };

  const formats = [
    {
      id: 'json' as ExportFormat,
      name: 'JSON',
      description: 'Raw notebook data in JSON format',
      icon: FileText,
      extension: '.json'
    },
    {
      id: 'pdf' as ExportFormat,
      name: 'PDF',
      description: 'Formatted document with cells and outputs',
      icon: File,
      extension: '.pdf'
    },
    {
      id: 'csv' as ExportFormat,
      name: 'CSV',
      description: 'Tabular data with cell information',
      icon: Table,
      extension: '.csv'
    },
    {
      id: 'ipynb' as ExportFormat,
      name: 'Jupyter Notebook',
      description: 'Python notebook with LLM calls converted to code',
      icon: Code,
      extension: '.ipynb'
    }
  ];

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Download className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">
                Export Notebook
              </h3>
              <p className="text-sm text-gray-500 mt-1">
                Export "{notebookName}" in your preferred format
              </p>
            </div>
          </div>
          <IconButton onClick={onClose} disabled={isExporting}>
            <X className="h-4 w-4" />
          </IconButton>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Format Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">
              Export Format
            </label>
            <div className="space-y-2">
              {formats.map((format) => {
                const Icon = format.icon;
                return (
                  <div
                    key={format.id}
                    className={`relative border rounded-lg p-4 cursor-pointer transition-all ${
                      selectedFormat === format.id
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                    onClick={() => setSelectedFormat(format.id)}
                  >
                    <div className="flex items-start gap-3">
                      <Icon className={`h-5 w-5 mt-0.5 ${
                        selectedFormat === format.id ? 'text-blue-600' : 'text-gray-400'
                      }`} />
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-gray-900">
                            {format.name}
                          </span>
                          <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
                            {format.extension}
                          </span>
                        </div>
                        <p className="text-sm text-gray-600 mt-1">
                          {format.description}
                        </p>
                      </div>
                      {selectedFormat === format.id && (
                        <Check className="h-5 w-5 text-blue-600" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Custom Title */}
          <div>
            <label htmlFor="customTitle" className="block text-sm font-medium text-gray-700 mb-2">
              Custom Title (optional)
            </label>
            <input
              id="customTitle"
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder={notebookName}
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              disabled={isExporting}
            />
            <p className="text-xs text-gray-500 mt-1">
              Leave empty to use the notebook name
            </p>
          </div>

          {/* Options */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">
              Include in Export
            </label>
            <div className="space-y-3">
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={includeOutputs}
                  onChange={(e) => setIncludeOutputs(e.target.checked)}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                  disabled={isExporting}
                />
                <span className="ml-3 text-sm text-gray-700">
                  Cell outputs and execution results
                </span>
              </label>
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={includeVariables}
                  onChange={(e) => setIncludeVariables(e.target.checked)}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                  disabled={isExporting}
                />
                <span className="ml-3 text-sm text-gray-700">
                  Variables and their values
                </span>
              </label>
            </div>
          </div>

          {/* Format-specific notes */}
          {selectedFormat === 'pdf' && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <p className="text-sm text-blue-800">
                <strong>PDF Export:</strong> Creates a formatted document with syntax highlighting
                and proper formatting for printing or sharing.
              </p>
            </div>
          )}
          {selectedFormat === 'csv' && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-3">
              <p className="text-sm text-green-800">
                <strong>CSV Export:</strong> Exports cell data in tabular format, suitable for
                analysis in spreadsheet applications.
              </p>
            </div>
          )}
          {selectedFormat === 'json' && (
            <div className="bg-purple-50 border border-purple-200 rounded-lg p-3">
              <p className="text-sm text-purple-800">
                <strong>JSON Export:</strong> Raw notebook data that can be imported back or
                processed programmatically.
              </p>
            </div>
          )}
          {selectedFormat === 'ipynb' && (
            <div className="bg-orange-50 border border-orange-200 rounded-lg p-3">
              <p className="text-sm text-orange-800">
                <strong>Jupyter Notebook:</strong> Converts LLM prompts to Python code using OpenAI/OpenRouter APIs.
                Includes setup cells and variable substitution logic.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 p-6 border-t border-gray-200">
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={isExporting}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleExport}
            disabled={isExporting}
            className="gap-2"
          >
            {isExporting ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                Exporting...
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                Export {formats.find(f => f.id === selectedFormat)?.name}
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
};