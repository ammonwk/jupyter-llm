import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ApiService } from '../services/api';
import { useNotebookStore } from '../stores/notebookStore';
import { NotebookView } from './NotebookView';
import { FullPageLoading } from '../components/ui/LoadingStates';
import { ErrorHandler } from '../utils/errorHandling';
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
      ErrorHandler.handleApiError(error, 'load shared notebook');
      navigate('/');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <FullPageLoading message="Loading shared notebook..." />;
  }

  return <NotebookView />;
}