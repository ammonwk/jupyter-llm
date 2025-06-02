import React from 'react';
import { 
  Bold, 
  Italic, 
  List, 
  ListOrdered, 
  Link, 
  Code, 
  Heading1, 
  Heading2,
  Quote,
  Table,
  CheckSquare
} from 'lucide-react';
import { IconButton } from '../ui/IconButton';

interface MarkdownToolbarProps {
  onAction: (action: string, value?: string) => void;
}

export const MarkdownToolbar: React.FC<MarkdownToolbarProps> = ({ onAction }) => {
  const tools = [
    { icon: Bold, action: 'bold', title: 'Bold (Ctrl+B)' },
    { icon: Italic, action: 'italic', title: 'Italic (Ctrl+I)' },
    { icon: Heading1, action: 'heading1', title: 'Heading 1' },
    { icon: Heading2, action: 'heading2', title: 'Heading 2' },
    { divider: true },
    { icon: List, action: 'bullet-list', title: 'Bullet List' },
    { icon: ListOrdered, action: 'ordered-list', title: 'Numbered List' },
    { icon: CheckSquare, action: 'checkbox', title: 'Checkbox' },
    { divider: true },
    { icon: Quote, action: 'quote', title: 'Quote' },
    { icon: Code, action: 'code', title: 'Code' },
    { icon: Link, action: 'link', title: 'Link (Ctrl+K)' },
    { icon: Table, action: 'table', title: 'Table' },
  ];

  return (
    <div className="flex items-center gap-1 p-2 bg-gray-50 border-b border-gray-200">
      {tools.map((tool, index) => {
        if ('divider' in tool) {
          return <div key={index} className="w-px h-6 bg-gray-300 mx-1" />;
        }
        
        return (
          <IconButton
            key={tool.action}
            size="sm"
            variant="ghost"
            onClick={() => onAction(tool.action)}
            title={tool.title}
          >
            <tool.icon className="h-4 w-4" />
          </IconButton>
        );
      })}
    </div>
  );
};