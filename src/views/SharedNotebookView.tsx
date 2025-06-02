import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ApiService } from '../services/api';
import { useNotebookStore } from '../stores/notebookStore';
import { NotebookView } from './NotebookView';
import { Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';

export function SharedNotebookView() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const { setFromSharedNotebook } = useNotebookStore();

  useEffect(() => {
    if (!id) {
      navigate('/');
      return;
    }

    loadSharedNotebook(id);
  }, [id, navigate]);

  const loadSharedNotebook = async (notebookId: string) => {
    try {
      setLoading(true);
      const notebook = await ApiService.getSharedNotebook(notebookId);
      
      // Load the notebook into the store
      setFromSharedNotebook(notebook);
      
      toast.success('Viewing shared notebook in read-only mode');
    } catch (error) {
      console.error('Failed to load shared notebook:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to load shared notebook');
      navigate('/');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600 mx-auto" />
          <p className="mt-4 text-gray-600">Loading shared notebook...</p>
        </div>
      </div>
    );
  }

  return <NotebookView />;
}