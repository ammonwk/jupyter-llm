import React, { useState, useEffect } from 'react';
import { Search, Clock, Users, Star } from 'lucide-react';
import { Button } from '../ui/Button';
import { TemplateSkeleton } from '../ui/Skeleton';
import { ApiService, TemplateSummary } from '../../services/api';
import { useNotebookStore } from '../../stores/notebookStore';
import { cn } from '../../utils/cn';
import { ErrorHandler } from '../../utils/errorHandling';

interface TemplateBrowserProps {
  onClose: () => void;
}

export const TemplateBrowser: React.FC<TemplateBrowserProps> = ({ onClose }) => {
  const [templates, setTemplates] = useState<TemplateSummary[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>('');

  useEffect(() => {
    loadTemplates();
    loadCategories();
  }, [searchQuery, selectedCategory, selectedDifficulty]);

  const loadTemplates = async () => {
    setLoading(true);
    try {
      const data = await ApiService.getTemplates({
        search: searchQuery || undefined,
        category: selectedCategory || undefined,
        difficulty: selectedDifficulty || undefined,
        limit: 50,
      });
      setTemplates(data);
    } catch (error) {
      ErrorHandler.handleApiError(error, 'load templates');
    } finally {
      setLoading(false);
    }
  };

  const loadCategories = async () => {
    try {
      const data = await ApiService.getTemplateCategories();
      setCategories(data);
    } catch (error) {
      ErrorHandler.handleSilent(error, 'template:load-categories');
    }
  };

  const handleUseTemplate = async (templateId: string) => {
    try {
      const templateData = await ApiService.useTemplate(templateId);
      
      // Create new notebook from template
      const { createNewNotebook, updateCell, updateNotebookMeta, saveNotebook } = useNotebookStore.getState();
      
      createNewNotebook(templateData.name);
      updateNotebookMeta({
        name: templateData.name,
        description: templateData.description,
      });

      // Add template cells
      templateData.cells.forEach((cellData, index) => {
        const { addCell } = useNotebookStore.getState();
        addCell(cellData.type, index);
        
        // Update the cell content
        setTimeout(() => {
          const { cells } = useNotebookStore.getState();
          const newCell = cells[index];
          if (newCell) {
            updateCell(newCell.id, { content: cellData.content });
          }
        }, 0);
      });

      // Save the new notebook
      setTimeout(async () => {
        await saveNotebook();
      }, 100);

      onClose();
    } catch (error) {
      ErrorHandler.handleApiError(error, 'apply template');
    }
  };

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case 'beginner':
        return 'text-green-600 bg-green-100';
      case 'intermediate':
        return 'text-yellow-600 bg-yellow-100';
      case 'advanced':
        return 'text-red-600 bg-red-100';
      default:
        return 'text-gray-600 bg-gray-100';
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'marketing':
        return '📈';
      case 'research':
        return '🔬';
      case 'development':
        return '💻';
      case 'business':
        return '💼';
      case 'content':
        return '📝';
      default:
        return '📄';
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-6xl h-[80vh] flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-gray-900">Template Library</h2>
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
          </div>

          {/* Search and filters */}
          <div className="flex gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search templates..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">All Categories</option>
              {categories.map((category) => (
                <option key={category} value={category}>
                  {getCategoryIcon(category)} {category.charAt(0).toUpperCase() + category.slice(1)}
                </option>
              ))}
            </select>

            <select
              value={selectedDifficulty}
              onChange={(e) => setSelectedDifficulty(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">All Levels</option>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </div>
        </div>

        {/* Template grid */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <TemplateSkeleton />
          ) : templates.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-gray-500">No templates found.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {templates.map((template) => (
                <div
                  key={template.id}
                  className="border border-gray-200 rounded-lg p-6 hover:shadow-md transition-shadow bg-white"
                >
                  {/* Header */}
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xl">{getCategoryIcon(template.category)}</span>
                      {template.isOfficial && (
                        <Star className="h-4 w-4 text-yellow-500 fill-current" />
                      )}
                    </div>
                    <span className={cn(
                      'px-2 py-1 text-xs rounded-full',
                      getDifficultyColor(template.difficulty)
                    )}>
                      {template.difficulty}
                    </span>
                  </div>

                  {/* Content */}
                  <h3 className="font-semibold text-gray-900 mb-2">
                    {template.name}
                  </h3>
                  <p className="text-sm text-gray-600 mb-4 line-clamp-3">
                    {template.description}
                  </p>

                  {/* Tags */}
                  <div className="flex flex-wrap gap-1 mb-4">
                    {template.tags.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-1 text-xs bg-gray-100 text-gray-600 rounded"
                      >
                        {tag}
                      </span>
                    ))}
                    {template.tags.length > 3 && (
                      <span className="px-2 py-1 text-xs bg-gray-100 text-gray-600 rounded">
                        +{template.tags.length - 3}
                      </span>
                    )}
                  </div>

                  {/* Footer */}
                  <div className="flex items-center justify-between text-xs text-gray-500 mb-4">
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {template.estimatedTime}
                      </span>
                      <span className="flex items-center gap-1">
                        <Users className="h-3 w-3" />
                        {template.usageCount}
                      </span>
                      <span>{template.cellCount} cells</span>
                    </div>
                  </div>

                  {/* Action */}
                  <Button
                    onClick={() => handleUseTemplate(template.id)}
                    className="w-full"
                    size="sm"
                  >
                    Use Template
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};