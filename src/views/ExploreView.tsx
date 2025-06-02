import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Search, 
  Filter, 
  TrendingUp, 
  Clock, 
  Heart, 
  BookOpen,
  Star,
  Copy,
  Eye,
  Users,
  ArrowUpRight
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { IconButton } from '../components/ui/IconButton';
import { NotebookSkeleton } from '../components/ui/Skeleton';
import { ApiService, NotebookSummary } from '../services/api';
import { useAuthStore } from '../stores/authStore';
import { PageLayout } from '../components/layout/PageLayout';
import { cn } from '../utils/cn';
import toast from 'react-hot-toast';

type SortOption = 'trending' | 'recent' | 'popular' | 'mostViewed';
type TimeFilter = 'all' | 'today' | 'week' | 'month';

export const ExploreView: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [notebooks, setNotebooks] = useState<NotebookSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('trending');
  const [timeFilter] = useState<TimeFilter>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [likedNotebooks, setLikedNotebooks] = useState<Set<string>>(new Set());

  // Mock data for trending tags
  const trendingTags = [
    'data-analysis',
    'content-creation',
    'code-generation',
    'research',
    'marketing',
    'education',
    'automation',
    'creative-writing'
  ];

  useEffect(() => {
    loadPublicNotebooks();
    loadLikedNotebooks();
  }, [searchQuery, sortBy, timeFilter, selectedTags]);

  const loadPublicNotebooks = async () => {
    setLoading(true);
    try {
      const data = await ApiService.getPublicNotebooks(50);
      
      // Apply client-side filtering and sorting
      let filtered = data;
      
      // Note: Tags filtering would need to be added to backend API
      // Currently NotebookSummary doesn't include tags
      
      // Sort
      filtered.sort((a, b) => {
        switch (sortBy) {
          case 'recent':
            return b.updatedAt - a.updatedAt;
          case 'popular':
            return (b.cellCount || 0) - (a.cellCount || 0);
          case 'mostViewed':
            return (b.lastExecutionTime || 0) - (a.lastExecutionTime || 0);
          default: // trending
            // Mock trending score based on recency and views
            const scoreA = (a.cellCount || 0) * (1 / (Date.now() - a.updatedAt));
            const scoreB = (b.cellCount || 0) * (1 / (Date.now() - b.updatedAt));
            return scoreB - scoreA;
        }
      });
      
      setNotebooks(filtered);
    } catch (error) {
      console.error('Failed to load public notebooks:', error);
      toast.error('Failed to load notebooks');
    } finally {
      setLoading(false);
    }
  };

  const loadLikedNotebooks = () => {
    // In a real app, this would load from the API
    const liked = localStorage.getItem('liked-notebooks');
    if (liked) {
      setLikedNotebooks(new Set(JSON.parse(liked)));
    }
  };

  const handleLike = (notebookId: string) => {
    const newLiked = new Set(likedNotebooks);
    if (newLiked.has(notebookId)) {
      newLiked.delete(notebookId);
    } else {
      newLiked.add(notebookId);
    }
    setLikedNotebooks(newLiked);
    localStorage.setItem('liked-notebooks', JSON.stringify(Array.from(newLiked)));
  };

  const handleDuplicate = async (notebookId: string) => {
    if (!user) {
      toast.error('Please login to duplicate notebooks');
      navigate('/login');
      return;
    }
    
    try {
      const duplicated = await ApiService.duplicateNotebook(notebookId);
      toast.success('Notebook duplicated successfully');
      navigate(`/?notebook=${duplicated.id}`);
    } catch (error) {
      console.error('Failed to duplicate notebook:', error);
      toast.error('Failed to duplicate notebook');
    }
  };

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    
    if (days === 0) return 'Today';
    if (days === 1) return 'Yesterday';
    if (days < 7) return `${days} days ago`;
    if (days < 30) return `${Math.floor(days / 7)} weeks ago`;
    return date.toLocaleDateString();
  };

  const sortOptions: { value: SortOption; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { value: 'trending', label: 'Trending', icon: TrendingUp },
    { value: 'recent', label: 'Recent', icon: Clock },
    { value: 'popular', label: 'Popular', icon: Star },
    { value: 'mostViewed', label: 'Most Used', icon: Eye }
  ];

  return (
    <PageLayout
      header={{
        title: 'Explore Public Notebooks',
        actions: (
          <Button onClick={() => navigate('/')} variant="secondary">
            Back to Editor
          </Button>
        )
      }}
    >
        <div className="flex flex-col sm:flex-row gap-4 mb-6">
          {/* Search */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search notebooks..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          {/* Sort */}
          <div className="flex gap-2">
            {sortOptions.map((option) => (
              <Button
                key={option.value}
                variant={sortBy === option.value ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setSortBy(option.value)}
                className="gap-2"
              >
                <option.icon className="h-4 w-4" />
                {option.label}
              </Button>
            ))}
          </div>

          {/* Filter toggle */}
          <IconButton
            variant={showFilters ? 'primary' : 'secondary'}
            onClick={() => setShowFilters(!showFilters)}
            title="Toggle filters"
          >
            <Filter className="h-4 w-4" />
          </IconButton>
        </div>

        {/* Tag filters */}
        {showFilters && (
          <div className="mb-6 p-4 bg-white rounded-lg border border-gray-200">
            <h3 className="text-sm font-medium text-gray-900 mb-3">Filter by tags</h3>
            <div className="flex flex-wrap gap-2">
              {trendingTags.map((tag) => (
                <button
                  key={tag}
                  onClick={() => {
                    if (selectedTags.includes(tag)) {
                      setSelectedTags(selectedTags.filter(t => t !== tag));
                    } else {
                      setSelectedTags([...selectedTags, tag]);
                    }
                  }}
                  className={cn(
                    'px-3 py-1 rounded-full text-sm font-medium transition-colors',
                    selectedTags.includes(tag)
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  )}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Results */}
        {loading ? (
          <NotebookSkeleton />
        ) : notebooks.length === 0 ? (
          <div className="text-center py-12">
            <BookOpen className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No notebooks found</h3>
            <p className="text-gray-600">Try adjusting your filters or search query</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {notebooks.map((notebook) => (
              <div
                key={notebook.id}
                className="bg-white rounded-lg border border-gray-200 hover:shadow-lg transition-shadow overflow-hidden"
              >
                {/* Card header */}
                <div className="p-6">
                  <div className="flex items-start justify-between mb-3">
                    <h3 className="font-semibold text-gray-900 line-clamp-2">
                      {notebook.name}
                    </h3>
                    <IconButton
                      size="sm"
                      variant="ghost"
                      onClick={() => handleLike(notebook.id)}
                      className={likedNotebooks.has(notebook.id) ? 'text-red-600' : ''}
                    >
                      <Heart 
                        className={cn(
                          'h-4 w-4',
                          likedNotebooks.has(notebook.id) && 'fill-current'
                        )} 
                      />
                    </IconButton>
                  </div>

                  {notebook.description && (
                    <p className="text-sm text-gray-600 mb-4 line-clamp-2">
                      {notebook.description}
                    </p>
                  )}

                  {/* Stats */}
                  <div className="flex items-center gap-4 text-xs text-gray-500 mb-4">
                    <span className="flex items-center gap-1">
                      <Eye className="h-3 w-3" />
                      {notebook.cellCount || 0} cells
                    </span>
                    <span className="flex items-center gap-1">
                      <BookOpen className="h-3 w-3" />
                      {notebook.cellCount} cells
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {formatDate(notebook.updatedAt)}
                    </span>
                  </div>

                  {/* Author */}
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-6 h-6 bg-gray-300 rounded-full flex items-center justify-center">
                      <Users className="h-3 w-3 text-gray-600" />
                    </div>
                    <span className="text-sm text-gray-700">
                      Anonymous
                    </span>
                  </div>

                  {/* Tags - Note: would need to add to NotebookSummary interface */}
                </div>

                {/* Card footer */}
                <div className="px-6 py-3 bg-gray-50 border-t border-gray-200 flex items-center justify-between">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => navigate(`/shared/${notebook.id}`)}
                    className="gap-1"
                  >
                    View
                    <ArrowUpRight className="h-3 w-3" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleDuplicate(notebook.id)}
                    className="gap-1"
                  >
                    <Copy className="h-3 w-3" />
                    Duplicate
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
    </PageLayout>
  );
};