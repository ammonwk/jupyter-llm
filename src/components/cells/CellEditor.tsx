import React, { useRef, useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '../../utils/cn';
import type { Cell } from '../../types/notebook';
import { VariablePicker } from './VariablePicker';
import { MarkdownToolbar } from './MarkdownToolbar';
import { IconButton } from '../ui/IconButton';

interface CellEditorProps {
  cell: Cell;
  isActive: boolean;
  onChange: (content: string) => void;
  onFocus: () => void;
}

export const CellEditor: React.FC<CellEditorProps> = ({ 
  cell, 
  isActive, 
  onChange, 
  onFocus 
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isEditing, setIsEditing] = React.useState(isActive);
  const [showVariablePicker, setShowVariablePicker] = useState(false);
  const [variablePickerPosition, setVariablePickerPosition] = useState({ top: 0, left: 0 });
  const [variableSearchQuery, setVariableSearchQuery] = useState('');
  const [triggerPosition, setTriggerPosition] = useState<number | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    if (isActive && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [isActive]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [cell.content]);

  // Calculate position for variable picker dropdown
  const calculateDropdownPosition = (textarea: HTMLTextAreaElement, cursorPos: number) => {
    // Get the textarea's position relative to its offsetParent
    const containerRect = containerRef.current?.getBoundingClientRect();
    
    if (!containerRect) return { top: 0, left: 0 };
    
    // Create a temporary element to measure text dimensions
    const tempDiv = document.createElement('div');
    const textareaStyles = window.getComputedStyle(textarea);
    
    // Copy essential styles
    tempDiv.style.position = 'absolute';
    tempDiv.style.visibility = 'hidden';
    tempDiv.style.whiteSpace = 'pre-wrap';
    tempDiv.style.font = textareaStyles.font;
    tempDiv.style.fontSize = textareaStyles.fontSize;
    tempDiv.style.fontFamily = textareaStyles.fontFamily;
    tempDiv.style.lineHeight = textareaStyles.lineHeight;
    tempDiv.style.letterSpacing = textareaStyles.letterSpacing;
    tempDiv.style.padding = textareaStyles.padding;
    tempDiv.style.border = textareaStyles.border;
    tempDiv.style.width = `${textarea.clientWidth}px`;
    
    // Get text before cursor and add it to temp div
    const textBeforeCursor = textarea.value.substring(0, cursorPos);
    tempDiv.textContent = textBeforeCursor;
    
    // Add a span at the cursor position
    const cursorSpan = document.createElement('span');
    cursorSpan.textContent = '|';
    tempDiv.appendChild(cursorSpan);
    
    // Add to container (not body) for accurate measurement
    containerRef.current?.appendChild(tempDiv);
    
    // Get the position of the cursor span
    const cursorSpanRect = cursorSpan.getBoundingClientRect();
    
    // Calculate relative positions
    const relativeTop = cursorSpanRect.top - containerRect.top + 
      parseInt(textareaStyles.lineHeight || '20') - 55;
    const relativeLeft = Math.max(10, cursorSpanRect.left - containerRect.left);
    
    // Clean up
    containerRef.current?.removeChild(tempDiv);
    
    return {
      top: relativeTop,
      left: relativeLeft
    };
  };


  // Handle input changes to detect {{ trigger
  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newValue = e.target.value;
    const cursorPos = e.target.selectionStart;
    
    onChange(newValue);
    
    // Check if user just typed {{
    if (cursorPos >= 2) {
      const lastTwo = newValue.substring(cursorPos - 2, cursorPos);
      if (lastTwo === '{{' && cell.type === 'prompt') {
        setTriggerPosition(cursorPos - 2);
        setVariableSearchQuery('');
        setShowVariablePicker(true);
        
        // Calculate dropdown position
        const position = calculateDropdownPosition(e.target, cursorPos);
        setVariablePickerPosition(position);
      }
    }
    
    // Update search query if picker is open
    if (showVariablePicker && triggerPosition !== null) {
      const afterTrigger = newValue.substring(triggerPosition + 2, cursorPos);
      
      // Check if user typed closing braces
      if (afterTrigger.includes('}')) {
        setShowVariablePicker(false);
        setTriggerPosition(null);
        setVariableSearchQuery('');
      } else {
        // Update search query
        setVariableSearchQuery(afterTrigger);
      }
    }
  };

  // Handle variable selection
  const handleVariableSelect = (variableName: string) => {
    if (textareaRef.current && triggerPosition !== null) {
      const textarea = textareaRef.current;
      const cursorPos = textarea.selectionStart;
      const content = textarea.value;
      
      // Replace from {{ to current cursor position with {{variableName}}
      const beforeTrigger = content.substring(0, triggerPosition);
      const afterCursor = content.substring(cursorPos);
      const newContent = beforeTrigger + '{{' + variableName + '}}' + afterCursor;
      
      onChange(newContent);
      
      // Set cursor position after the inserted variable
      setTimeout(() => {
        const newCursorPos = triggerPosition + variableName.length + 4; // 4 for {{}}
        textarea.selectionStart = textarea.selectionEnd = newCursorPos;
        textarea.focus();
      }, 0);
      
      setShowVariablePicker(false);
      setTriggerPosition(null);
      setVariableSearchQuery('');
    }
  };

  const handleMarkdownAction = (action: string) => {
    if (!textareaRef.current) return;
    
    const textarea = textareaRef.current;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = textarea.value;
    const selectedText = text.substring(start, end);
    
    let newText = '';
    let cursorOffset = 0;
    
    switch (action) {
      case 'bold':
        newText = `**${selectedText || 'bold text'}**`;
        cursorOffset = selectedText ? newText.length : 2;
        break;
      case 'italic':
        newText = `*${selectedText || 'italic text'}*`;
        cursorOffset = selectedText ? newText.length : 1;
        break;
      case 'heading1':
        newText = `# ${selectedText || 'Heading 1'}`;
        cursorOffset = 2;
        break;
      case 'heading2':
        newText = `## ${selectedText || 'Heading 2'}`;
        cursorOffset = 3;
        break;
      case 'bullet-list':
        newText = `- ${selectedText || 'List item'}`;
        cursorOffset = 2;
        break;
      case 'ordered-list':
        newText = `1. ${selectedText || 'List item'}`;
        cursorOffset = 3;
        break;
      case 'checkbox':
        newText = `- [ ] ${selectedText || 'Task'}`;
        cursorOffset = 6;
        break;
      case 'quote':
        newText = `> ${selectedText || 'Quote'}`;
        cursorOffset = 2;
        break;
      case 'code':
        if (selectedText.includes('\n')) {
          newText = `\`\`\`\n${selectedText}\n\`\`\``;
          cursorOffset = 4;
        } else {
          newText = `\`${selectedText || 'code'}\``;
          cursorOffset = selectedText ? newText.length : 1;
        }
        break;
      case 'link':
        newText = `[${selectedText || 'link text'}](url)`;
        cursorOffset = selectedText ? newText.length - 5 : 1;
        break;
      case 'table':
        newText = `| Header 1 | Header 2 |\n|----------|----------|\n| Cell 1   | Cell 2   |`;
        cursorOffset = 2;
        break;
      default:
        return;
    }
    
    const newContent = text.substring(0, start) + newText + text.substring(end);
    onChange(newContent);
    
    // Set cursor position
    setTimeout(() => {
      textarea.focus();
      textarea.selectionStart = textarea.selectionEnd = start + cursorOffset;
    }, 0);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    // Let the variable picker handle navigation keys when open
    if (showVariablePicker && ['ArrowDown', 'ArrowUp', 'Enter', 'Tab', 'Escape'].includes(e.key)) {
      return;
    }
    
    if (e.key === 'Enter' && e.shiftKey) {
      e.preventDefault();
      const textarea = e.target as HTMLTextAreaElement;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const newContent = 
        cell.content.substring(0, start) + '\n' + cell.content.substring(end);
      onChange(newContent);
      setTimeout(() => {
        textarea.selectionStart = textarea.selectionEnd = start + 1;
      }, 0);
    }
  };

  // Also check on keyup as a fallback
  const handleKeyUp = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const textarea = e.currentTarget;
    const cursorPos = textarea.selectionStart;
    
    if (cursorPos >= 2 && cell.type === 'prompt') {
      const content = textarea.value;
      const lastTwo = content.substring(cursorPos - 2, cursorPos);
      
      if (lastTwo === '{{' && !showVariablePicker) {
        setTriggerPosition(cursorPos - 2);
        setVariableSearchQuery('');
        setShowVariablePicker(true);
        
        const position = calculateDropdownPosition(textarea, cursorPos);
        setVariablePickerPosition(position);
      }
    }
  };

  // Handle cursor position changes to close picker if needed
  const handleSelectionChange = (e: React.SyntheticEvent<HTMLTextAreaElement>) => {
    const textarea = e.target as HTMLTextAreaElement;
    const cursorPos = textarea.selectionStart;
    
    if (showVariablePicker && triggerPosition !== null) {
      // Close picker if cursor moved before the trigger
      if (cursorPos < triggerPosition + 2) {
        setShowVariablePicker(false);
        setTriggerPosition(null);
        setVariableSearchQuery('');
      }
    }
  };

  if (cell.type === 'markdown' && !isEditing && !isActive) {
    return (
      <div 
        className="px-4 py-2 cursor-text min-h-[60px]"
        onClick={() => {
          setIsEditing(true);
          onFocus();
        }}
      >
        {cell.content ? (
          <div className="prose prose-sm max-w-none">
            <ReactMarkdown>
              {cell.content}
            </ReactMarkdown>
          </div>
        ) : (
          <p className="text-gray-400 italic">Click to edit markdown...</p>
        )}
      </div>
    );
  }

  return (
    <div className="relative" ref={containerRef}>
      {cell.type === 'markdown' && isActive && (
        <div className="flex items-center justify-between border-b border-gray-200 bg-gray-50 px-2 py-1">
          <MarkdownToolbar onAction={handleMarkdownAction} />
          <IconButton
            size="sm"
            variant="ghost"
            onClick={() => setShowPreview(!showPreview)}
            title={showPreview ? "Edit" : "Preview"}
          >
            {showPreview ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </IconButton>
        </div>
      )}
      
      {cell.type === 'markdown' && showPreview && isActive ? (
        <div 
          className="px-4 py-3 min-h-[100px] cursor-text"
          onClick={() => setShowPreview(false)}
        >
          <div className="prose prose-sm max-w-none">
            <ReactMarkdown>{cell.content || '*Empty markdown - click to edit*'}</ReactMarkdown>
          </div>
        </div>
      ) : (
      <textarea
        ref={textareaRef}
        value={cell.content}
        onChange={handleInputChange}
        onSelect={handleSelectionChange}
        onFocus={() => {
          onFocus();
          setIsEditing(true);
        }}
        onBlur={() => {
          if (cell.type === 'markdown') {
            setIsEditing(false);
          }
        }}
        onKeyDown={handleKeyDown}
        onKeyUp={handleKeyUp}
        placeholder={
          cell.type === 'prompt' 
            ? 'Enter your prompt here... Use {{variable_name}} to reference outputs from other cells'
            : cell.type === 'code'
            ? 'Enter Python code here... Variables are shared between cells via notebook_vars'
            : 'Enter markdown text...'
        }
        className={cn(
          'w-full px-4 py-2 resize-none outline-none bg-transparent',
          'font-mono text-sm leading-relaxed',
          'placeholder:text-gray-400',
          'min-h-[60px]'
        )}
        style={{
          fontFamily: cell.type === 'markdown' ? 'inherit' : 'monospace',
        }}
      />
      )}
      
      {cell.type === 'prompt' && (
        <div className="absolute bottom-2 right-4 text-xs text-gray-400">
          <kbd className="px-1 py-0.5 bg-gray-100 rounded">Shift</kbd> + <kbd className="px-1 py-0.5 bg-gray-100 rounded">Enter</kbd> for new line
        </div>
      )}
      
      <VariablePicker
        isOpen={showVariablePicker}
        position={variablePickerPosition}
        searchQuery={variableSearchQuery}
        onSelect={handleVariableSelect}
        onClose={() => {
          setShowVariablePicker(false);
          setTriggerPosition(null);
          setVariableSearchQuery('');
        }}
      />
    </div>
  );
};