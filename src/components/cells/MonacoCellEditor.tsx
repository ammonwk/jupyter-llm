import React, { useRef, useEffect, useState } from 'react';
import Editor, { Monaco } from '@monaco-editor/react';
import ReactMarkdown from 'react-markdown';
import { cn } from '../../utils/cn';
import type { Cell } from '../../types/notebook';
import { VariablePicker } from './VariablePicker';
import { useNotebookStore } from '../../stores/notebookStore';

interface MonacoCellEditorProps {
  cell: Cell;
  isActive: boolean;
  onChange: (content: string) => void;
  onFocus: () => void;
}

export const MonacoCellEditor: React.FC<MonacoCellEditorProps> = ({ 
  cell, 
  isActive, 
  onChange, 
  onFocus 
}) => {
  const editorRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isEditing, setIsEditing] = useState(isActive);
  const [showVariablePicker, setShowVariablePicker] = useState(false);
  const [variablePickerPosition] = useState({ top: 0, left: 0 });
  const [variableSearchQuery, setVariableSearchQuery] = useState('');
  const [triggerPosition, setTriggerPosition] = useState<number | null>(null);
  const { variables } = useNotebookStore();

  useEffect(() => {
    if (isActive && editorRef.current) {
      editorRef.current.focus();
    }
  }, [isActive]);

  const handleEditorMount = (editor: any, monaco: Monaco) => {
    editorRef.current = editor;

    // Configure language features
    if (cell.type === 'code') {
      // Python language configuration is handled by Monaco's built-in support
    }

    // Add custom variable completion provider for prompt cells
    if (cell.type === 'prompt') {
      monaco.languages.registerCompletionItemProvider('plaintext', {
        triggerCharacters: ['{'],
        provideCompletionItems: (model, position) => {
          const word = model.getWordUntilPosition(position);
          const range = {
            startLineNumber: position.lineNumber,
            endLineNumber: position.lineNumber,
            startColumn: word.startColumn,
            endColumn: word.endColumn
          };

          const suggestions = variables.map(variable => ({
            label: `{${variable.name}}`,
            kind: monaco.languages.CompletionItemKind.Variable,
            insertText: `{${variable.name}}`,
            range: range,
            detail: `Variable from cell output`,
            documentation: {
              value: `Current value: ${JSON.stringify(variable.value).slice(0, 100)}...`
            }
          }));

          return { suggestions };
        }
      });
    }

    // Add keyboard shortcuts
    editor.addAction({
      id: 'run-cell',
      label: 'Run Cell',
      keybindings: [monaco.KeyMod.Shift | monaco.KeyCode.Enter],
      contextMenuGroupId: 'execution',
      contextMenuOrder: 1.5,
      run: () => {
        const { executeCell } = useNotebookStore.getState();
        executeCell(cell.id);
      }
    });

    // Update editor layout on container resize
    const resizeObserver = new ResizeObserver(() => {
      editor.layout();
    });
    
    if (containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    return () => {
      resizeObserver.disconnect();
    };
  };

  const handleVariableInsert = (variableName: string) => {
    if (editorRef.current && triggerPosition !== null) {
      const model = editorRef.current.getModel();
      const position = model.getPositionAt(triggerPosition);
      const range = {
        startLineNumber: position.lineNumber,
        startColumn: position.column,
        endLineNumber: position.lineNumber,
        endColumn: position.column + variableSearchQuery.length + 2 // +2 for {{ }}
      };
      
      editorRef.current.executeEdits('insert-variable', [{
        range,
        text: `{{${variableName}}}`,
        forceMoveMarkers: true
      }]);
    }
    setShowVariablePicker(false);
    setVariableSearchQuery('');
    setTriggerPosition(null);
  };

  const getLanguage = () => {
    switch (cell.type) {
      case 'code':
        return 'python';
      case 'markdown':
        return 'markdown';
      default:
        return 'plaintext';
    }
  };

  const getEditorTheme = () => {
    // You can implement dark mode detection here
    return 'vs';
  };

  const editorOptions = {
    minimap: { enabled: false },
    fontSize: 14,
    lineNumbers: cell.type === 'code' ? 'on' as const : 'off' as const,
    glyphMargin: false,
    folding: cell.type === 'code',
    lineDecorationsWidth: 0,
    lineNumbersMinChars: 3,
    renderLineHighlight: 'line' as const,
    scrollBeyondLastLine: false,
    wordWrap: 'on' as const,
    wrappingStrategy: 'advanced' as const,
    automaticLayout: true,
    tabSize: 2,
    insertSpaces: true,
    formatOnPaste: true,
    formatOnType: true,
    scrollbar: {
      vertical: 'auto' as const,
      horizontal: 'hidden' as const,
      alwaysConsumeMouseWheel: false
    },
    suggest: {
      snippetsPreventQuickSuggestions: false,
      showIcons: true,
      showWords: true
    }
  };

  if (cell.type === 'markdown' && !isEditing && !isActive) {
    return (
      <div
        className="px-4 py-3 cursor-text min-h-[80px]"
        onClick={() => {
          setIsEditing(true);
          onFocus();
        }}
      >
        <div className="prose prose-sm max-w-none">
          <ReactMarkdown>{cell.content || '*Empty markdown cell - click to edit*'}</ReactMarkdown>
        </div>
      </div>
    );
  }

  return (
    <div 
      ref={containerRef}
      className={cn(
        "relative min-h-[80px]",
        cell.type === 'code' && "bg-gray-50"
      )}
      onClick={(e) => {
        if (!isActive) {
          e.stopPropagation();
          onFocus();
        }
      }}
    >
      <Editor
        height={cell.type === 'code' ? "200px" : "100px"}
        language={getLanguage()}
        value={cell.content}
        onChange={(value) => onChange(value || '')}
        onMount={handleEditorMount}
        theme={getEditorTheme()}
        options={editorOptions}
      />

      {/* Variable picker for prompt cells */}
      {showVariablePicker && cell.type === 'prompt' && (
        <VariablePicker
          isOpen={showVariablePicker}
          onClose={() => {
            setShowVariablePicker(false);
            setVariableSearchQuery('');
          }}
          onSelect={handleVariableInsert}
          position={variablePickerPosition}
          searchQuery={variableSearchQuery}
        />
      )}

      {/* Line numbers for non-code cells when active */}
      {cell.type !== 'code' && isActive && (
        <div className="absolute top-0 left-0 w-12 h-full bg-gray-50 border-r border-gray-200 pointer-events-none">
          <div className="text-xs text-gray-400 text-right pr-2 pt-3">1</div>
        </div>
      )}
    </div>
  );
};