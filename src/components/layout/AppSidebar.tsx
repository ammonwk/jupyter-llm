import React, { useState, useEffect } from 'react';
import { 
  FileText, 
  ChevronDown, 
  ChevronRight, 
  Clock, 
  BookTemplate, 
  Share2,
  Plus,
  Search
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';
import { Logo } from '../ui/Logo';
import { ApiService, NotebookSummary } from '../../services/api';
import { useNotebookStore } from '../../stores/notebookStore';
import { cn } from '../../utils/cn';

interface AppSidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

interface SidebarSection {
  id: string;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  isCollapsed: boolean;
  items: NotebookSummary[];
  loading?: boolean;
}

export const AppSidebar: React.FC<AppSidebarProps> = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const { notebookId, createNewNotebook } = useNotebookStore();
  const [sections, setSections] = useState<SidebarSection[]>([
    { id: 'my-notebooks', title: 'My Notebooks', icon: FileText, isCollapsed: false, items: [], loading: true },
    { id: 'recent', title: 'Recent', icon: Clock, isCollapsed: false, items: [], loading: true },
    { id: 'templates', title: 'Templates', icon: BookTemplate, isCollapsed: true, items: [] },
    { id: 'shared', title: 'Shared with Me', icon: Share2, isCollapsed: true, items: [] }
  ]);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    loadSidebarData();
  }, []);

  const loadSidebarData = async () => {
    try {
      // Load my notebooks
      const myNotebooks = await ApiService.listNotebooks({ limit: 10 });
      
      // Load recent notebooks (last 5)
      const recentNotebooks = await ApiService.listNotebooks({ 
        limit: 5
      });

      setSections(prev => prev.map(section => {
        if (section.id === 'my-notebooks') {
          return { ...section, items: myNotebooks, loading: false };
        }
        if (section.id === 'recent') {
          return { ...section, items: recentNotebooks, loading: false };
        }
        return section;
      }));
    } catch (error) {
      console.error('Failed to load sidebar data:', error);
      setSections(prev => prev.map(section => ({ ...section, loading: false })));
    }
  };

  const toggleSection = (sectionId: string) => {
    setSections(prev => prev.map(section => 
      section.id === sectionId 
        ? { ...section, isCollapsed: !section.isCollapsed }
        : section
    ));
  };

  const handleNotebookSelect = (notebookId: string) => {
    navigate(`/?notebook=${notebookId}`);
    onClose();
  };

  const handleNewNotebook = async () => {
    try {
      await createNewNotebook();
      // Refresh sidebar data after creating
      await loadSidebarData();
      onClose();
    } catch (error) {
      console.error('Failed to create notebook:', error);
    }
  };

  const filteredNotebooks = (items: NotebookSummary[]) => {
    if (!searchQuery) return items;
    return items.filter(item => 
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.description?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  };

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();
    
    if (isToday) {
      return date.toLocaleTimeString('en-US', { 
        hour: 'numeric', 
        minute: '2-digit',
        hour12: true 
      });
    }
    
    return date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric' 
    });
  };

  return (
    <>
      {/* Overlay */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={onClose}
        />
      )}
      
      {/* Sidebar */}
      <div className={cn(
        'fixed inset-y-0 left-0 z-50 w-80 bg-white border-r border-gray-200 transform transition-transform duration-200 ease-in-out lg:translate-x-0 lg:static lg:inset-0',
        isOpen ? 'translate-x-0' : '-translate-x-full'
      )}>
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-gray-200">
            <Logo size="sm" />
            <IconButton
              onClick={onClose}
              variant="ghost"
              size="sm"
              className="lg:hidden"
            >
              ×
            </IconButton>
          </div>

          {/* New notebook button */}
          <div className="p-4">
            <Button 
              onClick={handleNewNotebook}
              className="w-full gap-2"
              variant="primary"
            >
              <Plus className="h-4 w-4" />
              New Notebook
            </Button>
          </div>

          {/* Search */}
          <div className="px-4 pb-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search notebooks..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>

          {/* Navigation sections */}
          <div className="flex-1 overflow-y-auto">
            {sections.map((section) => (
              <div key={section.id} className="mb-1">
                <button
                  onClick={() => toggleSection(section.id)}
                  className="w-full flex items-center justify-between px-4 py-2 text-sm font-medium text-gray-900 hover:bg-gray-50"
                >
                  <div className="flex items-center gap-2">
                    <section.icon className="h-4 w-4 text-gray-600" />
                    <span>{section.title}</span>
                  </div>
                  {section.isCollapsed ? (
                    <ChevronRight className="h-4 w-4 text-gray-400" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-gray-400" />
                  )}
                </button>

                {!section.isCollapsed && (
                  <div className="ml-6 mr-2">
                    {section.loading ? (
                      <div className="py-2">
                        <div className="animate-pulse space-y-2">
                          {[1, 2, 3].map((i) => (
                            <div key={i} className="h-8 bg-gray-200 rounded" />
                          ))}
                        </div>
                      </div>
                    ) : filteredNotebooks(section.items).length === 0 ? (
                      <div className="py-4 px-2 text-sm text-gray-500 text-center">
                        {searchQuery ? 'No matches found' : 'No notebooks'}
                      </div>
                    ) : (
                      <div className="space-y-1 py-1">
                        {filteredNotebooks(section.items).map((notebook) => (
                          <button
                            key={notebook.id}
                            onClick={() => handleNotebookSelect(notebook.id)}
                            className={cn(
                              'w-full text-left px-2 py-2 text-sm rounded hover:bg-gray-50 transition-colors',
                              notebook.id === notebookId && 'bg-blue-50 text-blue-700 font-medium'
                            )}
                          >
                            <div className="flex items-center justify-between">
                              <span className="truncate flex-1">{notebook.name}</span>
                              <span className="text-xs text-gray-500 ml-2 whitespace-nowrap">
                                {formatDate(notebook.updatedAt)}
                              </span>
                            </div>
                            {notebook.description && (
                              <div className="text-xs text-gray-500 truncate mt-1">
                                {notebook.description}
                              </div>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Footer */}
          <div className="p-4 border-t border-gray-200">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                navigate('/notebooks');
                onClose();
              }}
              className="w-full gap-2 text-sm"
            >
              <FileText className="h-4 w-4" />
              View All Notebooks
            </Button>
          </div>
        </div>
      </div>
    </>
  );
};