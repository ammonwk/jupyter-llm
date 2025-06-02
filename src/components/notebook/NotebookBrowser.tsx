import React, { useState, useEffect } from 'react';
import { Plus, Search, FileText, Calendar, Users, Trash2, Copy, ExternalLink } from 'lucide-react';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';
import { ApiService, NotebookSummary } from '../../services/api';
import { useNotebookStore } from '../../stores/notebookStore';
import { cn } from '../../utils/cn';

interface NotebookBrowserProps {
  onNotebookSelect: (id: string) => void;
  onNewNotebook: () => void;
}

export const NotebookBrowser: React.FC<NotebookBrowserProps> = ({
  onNotebookSelect,
  onNewNotebook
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
        ? await ApiService.getPublicNotebooks(50)
        : await ApiService.listNotebooks({ 
            limit: 50, 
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
      day: 'numeric',
      year: 'numeric'
    });
  };

  return (
    <div className="h-full flex flex-col bg-white">
      {/* Header */}
      <div className="p-6 border-b border-gray-200">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold text-gray-900">
            {showPublic ? 'Public Notebooks' : 'My Notebooks'}
          </h2>
          <Button onClick={onNewNotebook} className="gap-2">
            <Plus className="h-4 w-4" />
            New Notebook
          </Button>
        </div>

        {/* Search and filters */}
        <div className="flex gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search notebooks..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <div className="flex bg-gray-100 rounded-md p-1">
            <button
              onClick={() => setShowPublic(false)}
              className={cn(
                'px-3 py-1.5 text-sm rounded transition-colors',
                !showPublic ? 'bg-white shadow-sm' : 'text-gray-600 hover:text-gray-900'
              )}
            >
              My Notebooks
            </button>
            <button
              onClick={() => setShowPublic(true)}
              className={cn(
                'px-3 py-1.5 text-sm rounded transition-colors',
                showPublic ? 'bg-white shadow-sm' : 'text-gray-600 hover:text-gray-900'
              )}
            >
              Public
            </button>
          </div>
        </div>
      </div>

      {/* Notebook list */}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="flex items-center justify-center h-32">
            <div className="text-gray-500">Loading notebooks...</div>
          </div>
        ) : notebooks.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-32 text-gray-500">
            <FileText className="h-8 w-8 mb-2" />
            <p>{searchQuery ? 'No notebooks found' : 'No notebooks yet'}</p>
            {!searchQuery && !showPublic && (
              <p className="text-sm mt-1">Create your first notebook to get started</p>
            )}
          </div>
        ) : (
          <div className="p-4 space-y-2">
            {notebooks.map((notebook) => (
              <div
                key={notebook.id}
                onClick={() => onNotebookSelect(notebook.id)}
                className={cn(
                  'group p-4 border rounded-lg cursor-pointer transition-all hover:shadow-md',
                  notebook.id === notebookId ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:border-gray-300'
                )}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-medium text-gray-900 truncate">
                        {notebook.name}
                      </h3>
                      {notebook.isPublic && (
                        <Users className="h-4 w-4 text-green-600" />
                      )}
                    </div>
                    
                    {notebook.description && (
                      <p className="text-sm text-gray-600 mb-2 line-clamp-2">
                        {notebook.description}
                      </p>
                    )}
                    
                    <div className="flex items-center gap-4 text-xs text-gray-500">
                      <span className="flex items-center gap-1">
                        <FileText className="h-3 w-3" />
                        {notebook.cellCount} cells
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {formatDate(notebook.updatedAt)}
                      </span>
                      {notebook.lastExecutionTime && (
                        <span>
                          Last run {formatDate(notebook.lastExecutionTime)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <IconButton
                      size="sm"
                      variant="ghost"
                      onClick={(e) => handleDuplicate(notebook.id, e)}
                      title="Duplicate notebook"
                    >
                      <Copy className="h-4 w-4" />
                    </IconButton>
                    
                    {notebook.isPublic && (
                      <IconButton
                        size="sm"
                        variant="ghost"
                        title="Public notebook"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </IconButton>
                    )}
                    
                    {!showPublic && (
                      <IconButton
                        size="sm"
                        variant="ghost"
                        onClick={(e) => handleDelete(notebook.id, e)}
                        title="Delete notebook"
                      >
                        <Trash2 className="h-4 w-4 text-red-600" />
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