import React, { useState, useEffect, useRef } from 'react';
import { Search, BookTemplate, FileText, Play, Save, Settings, Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cn } from '../../utils/cn';
import { useNotebookStore } from '../../stores/notebookStore';
import { ApiService, NotebookSummary } from '../../services/api';

interface Command {
  id: string;
  title: string;
  description?: string;
  icon: React.ComponentType<{ className?: string }>;
  action: () => void;
  group: string;
  keywords?: string[];
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ isOpen, onClose }) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [notebooks, setNotebooks] = useState<NotebookSummary[]>([]);
  const [recentCommands, setRecentCommands] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  
  const {
    createNewNotebook,
    saveNotebook,
    cells,
    executeCells,
  } = useNotebookStore();

  // Load notebooks for search
  useEffect(() => {
    if (isOpen) {
      loadNotebooks();
      loadRecentCommands();
      // Focus input when opened
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  const loadNotebooks = async () => {
    try {
      const data = await ApiService.listNotebooks({ limit: 20 });
      setNotebooks(data);
    } catch (error) {
      console.error('Failed to load notebooks:', error);
    }
  };

  const loadRecentCommands = () => {
    const recent = localStorage.getItem('recent-commands');
    if (recent) {
      setRecentCommands(JSON.parse(recent));
    }
  };

  const saveRecentCommand = (commandId: string) => {
    const recent = [commandId, ...recentCommands.filter(id => id !== commandId)].slice(0, 5);
    setRecentCommands(recent);
    localStorage.setItem('recent-commands', JSON.stringify(recent));
  };

  // Define base commands
  const baseCommands: Command[] = [
    {
      id: 'new-notebook',
      title: 'New Notebook',
      description: 'Create a new empty notebook',
      icon: Plus,
      group: 'Notebook',
      action: () => {
        createNewNotebook();
        onClose();
      },
      keywords: ['create', 'new', 'start']
    },
    {
      id: 'save-notebook',
      title: 'Save Notebook',
      description: 'Save current notebook',
      icon: Save,
      group: 'Notebook',
      action: async () => {
        await saveNotebook();
        onClose();
      },
      keywords: ['save', 'store']
    },
    {
      id: 'run-all',
      title: 'Run All Cells',
      description: 'Execute all cells in the notebook',
      icon: Play,
      group: 'Execution',
      action: async () => {
        const executableCells = cells
          .filter(cell => cell.type === 'prompt' || cell.type === 'code')
          .map(cell => cell.id);
        await executeCells(executableCells);
        onClose();
      },
      keywords: ['execute', 'run', 'play']
    },
    {
      id: 'browse-notebooks',
      title: 'Browse Notebooks',
      description: 'View all your notebooks',
      icon: FileText,
      group: 'Navigation',
      action: () => {
        navigate('/notebooks');
        onClose();
      },
      keywords: ['browse', 'list', 'view']
    },
    {
      id: 'browse-templates',
      title: 'Browse Templates',
      description: 'Explore notebook templates',
      icon: BookTemplate,
      group: 'Navigation',
      action: () => {
        navigate('/'); // Template browser is in NotebookView
        onClose();
      },
      keywords: ['templates', 'examples', 'starter']
    },
    {
      id: 'settings',
      title: 'Settings',
      description: 'Open application settings',
      icon: Settings,
      group: 'General',
      action: () => {
        // TODO: Implement settings
        onClose();
      },
      keywords: ['preferences', 'config']
    }
  ];

  // Create notebook commands
  const notebookCommands: Command[] = notebooks.map(notebook => ({
    id: `notebook-${notebook.id}`,
    title: notebook.name,
    description: notebook.description || `${notebook.cellCount} cells`,
    icon: FileText,
    group: 'Notebooks',
    action: () => {
      navigate(`/?notebook=${notebook.id}`);
      onClose();
    },
    keywords: [notebook.name.toLowerCase(), ...(notebook.description?.toLowerCase().split(' ') || [])]
  }));

  const allCommands = [...baseCommands, ...notebookCommands];

  // Fuzzy search implementation
  const fuzzySearch = (commands: Command[], searchQuery: string): Command[] => {
    if (!searchQuery) return commands;

    const query = searchQuery.toLowerCase();
    
    return commands
      .map(command => {
        let score = 0;
        const searchableText = [
          command.title,
          command.description || '',
          command.group,
          ...(command.keywords || [])
        ].join(' ').toLowerCase();

        // Exact title match gets highest score
        if (command.title.toLowerCase().includes(query)) {
          score += 100;
        }

        // Keywords match
        if (command.keywords?.some(keyword => keyword.includes(query))) {
          score += 50;
        }

        // Description match
        if (command.description?.toLowerCase().includes(query)) {
          score += 30;
        }

        // Fuzzy character matching
        let queryIndex = 0;
        for (let i = 0; i < searchableText.length && queryIndex < query.length; i++) {
          if (searchableText[i] === query[queryIndex]) {
            queryIndex++;
            score += 1;
          }
        }

        // Boost if all characters matched
        if (queryIndex === query.length) {
          score += 20;
        }

        return { command, score };
      })
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score)
      .map(({ command }) => command);
  };

  const filteredCommands = fuzzySearch(allCommands, query);

  // Group commands
  const groupedCommands = filteredCommands.reduce((groups, command) => {
    if (!groups[command.group]) {
      groups[command.group] = [];
    }
    groups[command.group].push(command);
    return groups;
  }, {} as Record<string, Command[]>);

  // Show recent commands when no query
  const showRecent = !query && recentCommands.length > 0;
  const recentCommandsData = showRecent 
    ? allCommands.filter(cmd => recentCommands.includes(cmd.id))
    : [];

  const displayCommands = showRecent ? recentCommandsData : filteredCommands;

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;

      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          setSelectedIndex(prev => Math.min(prev + 1, displayCommands.length - 1));
          break;
        case 'ArrowUp':
          e.preventDefault();
          setSelectedIndex(prev => Math.max(prev - 1, 0));
          break;
        case 'Enter':
          e.preventDefault();
          if (displayCommands[selectedIndex]) {
            saveRecentCommand(displayCommands[selectedIndex].id);
            displayCommands[selectedIndex].action();
          }
          break;
        case 'Escape':
          e.preventDefault();
          onClose();
          break;
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, selectedIndex, displayCommands, onClose]);

  // Reset selection when results change
  useEffect(() => {
    setSelectedIndex(0);
  }, [query, isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center pt-[20vh] px-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl">
        {/* Search input */}
        <div className="relative border-b border-gray-200">
          <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Search for commands or notebooks..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full pl-12 pr-4 py-4 text-lg border-0 rounded-t-lg focus:ring-0 focus:outline-none"
          />
        </div>

        {/* Results */}
        <div className="max-h-96 overflow-y-auto">
          {showRecent && (
            <div className="p-2">
              <div className="px-3 py-2 text-xs font-medium text-gray-500 uppercase tracking-wide">
                Recent
              </div>
              {recentCommandsData.map((command, index) => (
                <CommandItem
                  key={command.id}
                  command={command}
                  isSelected={index === selectedIndex}
                  onClick={() => {
                    saveRecentCommand(command.id);
                    command.action();
                  }}
                />
              ))}
            </div>
          )}

          {!showRecent && Object.entries(groupedCommands).map(([group, commands]) => (
            <div key={group} className="p-2">
              <div className="px-3 py-2 text-xs font-medium text-gray-500 uppercase tracking-wide">
                {group}
              </div>
              {commands.map((command) => {
                const globalIndex = filteredCommands.findIndex(c => c.id === command.id);
                return (
                  <CommandItem
                    key={command.id}
                    command={command}
                    isSelected={globalIndex === selectedIndex}
                    onClick={() => {
                      saveRecentCommand(command.id);
                      command.action();
                    }}
                  />
                );
              })}
            </div>
          ))}

          {displayCommands.length === 0 && (
            <div className="p-8 text-center text-gray-500">
              <Search className="h-12 w-12 mx-auto mb-4 text-gray-300" />
              <p>No commands found</p>
              <p className="text-sm mt-1">Try searching for something else</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-gray-200 px-4 py-3 text-xs text-gray-500 bg-gray-50 rounded-b-lg">
          <div className="flex items-center justify-between">
            <span>Use ↑↓ to navigate, ↵ to select, ESC to close</span>
            <span>{displayCommands.length} results</span>
          </div>
        </div>
      </div>
    </div>
  );
};

interface CommandItemProps {
  command: Command;
  isSelected: boolean;
  onClick: () => void;
}

const CommandItem: React.FC<CommandItemProps> = ({ command, isSelected, onClick }) => {
  return (
    <button
      onClick={onClick}
      className={cn(
        'w-full text-left px-3 py-3 rounded-md transition-colors',
        isSelected ? 'bg-blue-100 text-blue-900' : 'hover:bg-gray-100'
      )}
    >
      <div className="flex items-center gap-3">
        <command.icon className={cn(
          'h-5 w-5',
          isSelected ? 'text-blue-600' : 'text-gray-400'
        )} />
        <div className="flex-1 min-w-0">
          <div className="font-medium text-gray-900">
            {command.title}
          </div>
          {command.description && (
            <div className="text-sm text-gray-500 truncate">
              {command.description}
            </div>
          )}
        </div>
      </div>
    </button>
  );
};