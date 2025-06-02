import React, { useState } from 'react';
import { Variable, Search, Copy, Check, Filter } from 'lucide-react';
import { useNotebookStore } from '../../stores/notebookStore';

export const VariablesPanel: React.FC = () => {
  const { variables } = useNotebookStore();
  const [searchTerm, setSearchTerm] = useState('');
  const [copiedVar, setCopiedVar] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<'all' | 'string' | 'number' | 'object'>('all');

  // Filter variables based on search and type
  const filteredVariables = variables.filter(variable => {
    const matchesSearch = variable.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      JSON.stringify(variable.value).toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesType = filterType === 'all' || 
      (filterType === 'string' && typeof variable.value === 'string') ||
      (filterType === 'number' && typeof variable.value === 'number') ||
      (filterType === 'object' && typeof variable.value === 'object' && variable.value !== null);
    
    return matchesSearch && matchesType;
  });

  const copyToClipboard = (variableName: string) => {
    navigator.clipboard.writeText(`{{${variableName}}}`);
    setCopiedVar(variableName);
    setTimeout(() => setCopiedVar(null), 2000);
  };

  const getVariableType = (value: any): string => {
    if (value === null) return 'null';
    if (Array.isArray(value)) return 'array';
    return typeof value;
  };

  const getVariablePreview = (value: any): string => {
    if (typeof value === 'string') {
      return value.length > 500 ? value.slice(0, 500) + '...' : value;
    }
    return JSON.stringify(value, null, 2);
  };

  if (variables.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="text-center max-w-md">
          <Variable className="h-12 w-12 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No Variables Yet</h3>
          <p className="text-gray-500 mb-4">
            Variables are created when you execute cells that define them.
          </p>
          <div className="bg-gray-50 rounded-lg p-4 text-left">
            <p className="text-sm font-medium text-gray-700 mb-2">Example:</p>
            <code className="text-sm text-gray-600">
              Define a variable in a cell like:<br />
              <span className="text-blue-600">{"{{user_input}}"}</span> = "Hello, world!"
            </code>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Header with search and filters */}
      <div className="border-b border-gray-200 bg-white p-4 space-y-4">
        <div className="flex items-center gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search variables..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-gray-500" />
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value as any)}
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Types</option>
              <option value="string">Strings</option>
              <option value="number">Numbers</option>
              <option value="object">Objects</option>
            </select>
          </div>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-gray-600">
            {filteredVariables.length} of {variables.length} variables
          </span>
        </div>
      </div>

      {/* Variables Grid */}
      <div className="flex-1 overflow-y-auto p-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredVariables.map((variable) => (
            <div
              key={variable.name}
              className="bg-white border border-gray-200 rounded-lg overflow-hidden hover:shadow-md transition-shadow"
            >
              {/* Variable Header */}
              <div className="p-4 border-b border-gray-100 bg-gray-50">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <h3 className="font-mono text-sm font-semibold text-blue-600 truncate">
                      {variable.name}
                    </h3>
                    <p className="text-xs text-gray-500 mt-1">
                      Type: <span className="font-medium">{getVariableType(variable.value)}</span>
                    </p>
                  </div>
                  <button
                    onClick={() => copyToClipboard(variable.name)}
                    className="p-1.5 hover:bg-gray-200 rounded transition-colors"
                    title="Copy variable reference"
                  >
                    {copiedVar === variable.name ? (
                      <Check className="h-4 w-4 text-green-600" />
                    ) : (
                      <Copy className="h-4 w-4 text-gray-500" />
                    )}
                  </button>
                </div>
              </div>

              {/* Variable Value */}
              <div className="p-4">
                <div className="bg-gray-50 rounded p-3 max-h-48 overflow-y-auto">
                  <pre className="text-xs text-gray-700 whitespace-pre-wrap break-all">
                    {getVariablePreview(variable.value)}
                  </pre>
                </div>
                <div className="mt-3 pt-3 border-t border-gray-100">
                  <p className="text-xs text-gray-500">
                    From Cell: <span className="font-mono">{variable.cellId.slice(0, 8)}...</span>
                  </p>
                  <p className="text-xs text-gray-400 mt-1">
                    Use as: <code className="bg-gray-200 px-1 rounded">{`{{${variable.name}}}`}</code>
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};