import React, { useState, useEffect } from 'react';
import { Plus, Search, FileText, Calendar, Users, Trash2, Copy, X } from 'lucide-react';
import { IconButton } from '../ui/IconButton';
import { NotebookSkeleton } from '../ui/Skeleton';
import { ApiService, NotebookSummary } from '../../services/api';
import { useNotebookStore } from '../../stores/notebookStore';
import { cn } from '../../utils/cn';

interface NotebookBrowserSidebarProps {
  onNotebookSelect: (id: string) => void;
  onNewNotebook: () => void;
  onClose?: () => void;
}

export const NotebookBrowserSidebar: React.FC<NotebookBrowserSidebarProps> = ({
  onNotebookSelect,
  onNewNotebook,
  onClose
}) => {
  const [notebooks, setNotebooks] = useState<NotebookSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [showPublic, setShowPublic] = useState(false);
  const { notebookId } = useNotebookStore();

  const loadNotebooks = async () => {
    setLoading(true);
    try {
      const data = showPublic 
        ? await ApiService.getPublicNotebooks(20) // Reduced limit for sidebar
        : await ApiService.listNotebooks({ 
            limit: 20, // Reduced limit for sidebar
            search: searchQuery || undefined 
          });
      setNotebooks(data);
    } catch (error) {
      console.error('Failed to load notebooks:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotebooks();
  }, [showPublic, searchQuery]);

  const handleDelete = async (id: string, event: React.MouseEvent) => {
    event.stopPropagation();
    if (!confirm('Are you sure you want to delete this notebook?')) return;

    try {
      await ApiService.deleteNotebook(id);
      await loadNotebooks();
    } catch (error) {
      console.error('Failed to delete notebook:', error);
    }
  };

  const handleDuplicate = async (id: string, event: React.MouseEvent) => {
    event.stopPropagation();
    try {
      const duplicated = await ApiService.duplicateNotebook(id);
      await loadNotebooks();
      onNotebookSelect(duplicated.id);
    } catch (error) {
      console.error('Failed to duplicate notebook:', error);
    }
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric'
    });
  };

  return (
    <div className="h-full flex flex-col bg-white border-r border-gray-200">
      {/* Compact Header */}
      <div className="p-3 border-b border-gray-200">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-medium text-gray-900">
            {showPublic ? 'Public' : 'Notebooks'}
          </h3>
          <div className="flex items-center gap-1">
            <IconButton
              size="sm"
              variant="ghost"
              onClick={onNewNotebook}
              title="New notebook"
            >
              <Plus className="h-3 w-3" />
            </IconButton>
            {onClose && (
              <IconButton
                size="sm"
                variant="ghost"
                onClick={onClose}
                title="Close browser"
              >
                <X className="h-3 w-3" />
              </IconButton>
            )}
          </div>
        </div>

        {/* Compact Search */}
        <div className="relative mb-2">
          <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 h-3 w-3 text-gray-400" />
          <input
            type="text"
            placeholder="Search..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-7 pr-2 py-1.5 text-xs border border-gray-300 rounded focus:ring-1 focus:ring-blue-500 focus:border-transparent"
          />
        </div>

        {/* Compact Toggle */}
        <div className="flex bg-gray-100 rounded p-0.5">
          <button
            onClick={() => setShowPublic(false)}
            className={cn(
              'flex-1 px-2 py-1 text-xs rounded transition-colors',
              !showPublic ? 'bg-white shadow-sm' : 'text-gray-600 hover:text-gray-900'
            )}
          >
            Mine
          </button>
          <button
            onClick={() => setShowPublic(true)}
            className={cn(
              'flex-1 px-2 py-1 text-xs rounded transition-colors',
              showPublic ? 'bg-white shadow-sm' : 'text-gray-600 hover:text-gray-900'
            )}
          >
            Public
          </button>
        </div>
      </div>

      {/* Notebook list */}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="p-2">
            <NotebookSkeleton />
          </div>
        ) : notebooks.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-24 text-gray-500 p-2">
            <FileText className="h-4 w-4 mb-1" />
            <p className="text-xs text-center">
              {searchQuery ? 'No notebooks found' : 'No notebooks yet'}
            </p>
          </div>
        ) : (
          <div className="p-2 space-y-1">
            {notebooks.map((notebook) => (
              <div
                key={notebook.id}
                onClick={() => onNotebookSelect(notebook.id)}
                className={cn(
                  'group p-2 border rounded cursor-pointer transition-all hover:shadow-sm',
                  notebook.id === notebookId ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:border-gray-300'
                )}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1 mb-1">
                      <h4 className="text-xs font-medium text-gray-900 truncate">
                        {notebook.name}
                      </h4>
                      {notebook.isPublic && (
                        <Users className="h-3 w-3 text-green-600 flex-shrink-0" />
                      )}
                    </div>
                    
                    {notebook.description && (
                      <p className="text-xs text-gray-600 mb-1 line-clamp-1">
                        {notebook.description}
                      </p>
                    )}
                    
                    <div className="flex items-center gap-2 text-xs text-gray-500">
                      <span className="flex items-center gap-0.5">
                        <FileText className="h-2.5 w-2.5" />
                        {notebook.cellCount}
                      </span>
                      <span className="flex items-center gap-0.5">
                        <Calendar className="h-2.5 w-2.5" />
                        {formatDate(notebook.updatedAt)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity ml-1">
                    <IconButton
                      size="xs"
                      variant="ghost"
                      onClick={(e) => handleDuplicate(notebook.id, e)}
                      title="Duplicate notebook"
                    >
                      <Copy className="h-3 w-3" />
                    </IconButton>
                    
                    {!showPublic && (
                      <IconButton
                        size="xs"
                        variant="ghost"
                        onClick={(e) => handleDelete(notebook.id, e)}
                        title="Delete notebook"
                      >
                        <Trash2 className="h-3 w-3 text-red-600" />
                      </IconButton>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};