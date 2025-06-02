import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { NotebookBrowser } from '../components/notebook/NotebookBrowser';
import { useNotebookStore } from '../stores/notebookStore';
import { IconButton } from '../components/ui/IconButton';
import { Logo } from '../components/ui/Logo';
import { PageLayout, PageContent } from '../components/layout/PageLayout';
import { ErrorHandler } from '../utils/errorHandling';

export const NotebooksView: React.FC = () => {
  const navigate = useNavigate();
  const { createNewNotebook } = useNotebookStore();

  const handleNotebookSelect = (id: string) => {
    navigate(`/?notebook=${id}`);
  };

  const handleNewNotebook = () => {
    try {
      createNewNotebook();
      navigate('/');
    } catch (error) {
      ErrorHandler.handle(error, 'notebook:create');
    }
  };

  return (
    <PageLayout
      header={{
        leftContent: (
          <div className="flex items-center gap-4">
            <IconButton
              onClick={() => navigate('/')}
              title="Back to Editor"
              variant="ghost"
            >
              <ArrowLeft className="h-4 w-4" />
            </IconButton>
            <Logo size="sm" />
          </div>
        )
      }}
    >
      <PageContent card className="h-[calc(100vh-140px)]">
        <NotebookBrowser
          onNotebookSelect={handleNotebookSelect}
          onNewNotebook={handleNewNotebook}
        />
      </PageContent>
    </PageLayout>
  );
};