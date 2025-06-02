import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FileText, Globe, ArrowLeft, Clock, BarChart } from 'lucide-react';
import { ApiService, NotebookSummary } from '../services/api';
import { formatTimestamp } from '../utils/formatTime';

export function PublicNotebooksView() {
  const [notebooks, setNotebooks] = useState<NotebookSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    loadPublicNotebooks();
  }, []);

  const loadPublicNotebooks = async () => {
    try {
      setLoading(true);
      const publicNotebooks = await ApiService.getPublicNotebooks(50);
      setNotebooks(publicNotebooks);
    } catch (error) {
      console.error('Failed to load public notebooks:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate('/')}
              className="p-2 hover:bg-gray-100 rounded-md"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2">
              <Globe className="h-6 w-6 text-blue-600" />
              <h1 className="text-xl font-semibold">Public Notebooks</h1>
            </div>
          </div>
          <Link to="/" className="text-blue-600 hover:text-blue-700">
            Create your own →
          </Link>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        {loading ? (
          <div className="text-center py-12">
            <div className="animate-spin h-8 w-8 border-b-2 border-blue-600 rounded-full mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading public notebooks...</p>
          </div>
        ) : notebooks.length === 0 ? (
          <div className="text-center py-12">
            <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600">No public notebooks available yet.</p>
            <Link to="/" className="mt-4 inline-block text-blue-600 hover:text-blue-700">
              Create the first one →
            </Link>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {notebooks.map((notebook) => (
              <Link
                key={notebook.id}
                to={`/shared/${notebook.id}`}
                className="bg-white rounded-lg shadow-sm hover:shadow-md transition-shadow p-6 border border-gray-200"
              >
                <h3 className="font-semibold text-gray-900 mb-2 line-clamp-2">
                  {notebook.name}
                </h3>
                {notebook.description && (
                  <p className="text-sm text-gray-600 mb-4 line-clamp-3">
                    {notebook.description}
                  </p>
                )}
                <div className="flex items-center justify-between text-xs text-gray-500">
                  <div className="flex items-center gap-4">
                    <span className="flex items-center gap-1">
                      <FileText className="h-3 w-3" />
                      {notebook.cellCount} cells
                    </span>
                    {notebook.lastExecutionTime && (
                      <span className="flex items-center gap-1">
                        <BarChart className="h-3 w-3" />
                        Executed
                      </span>
                    )}
                  </div>
                  <span className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {formatTimestamp(notebook.updatedAt)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}