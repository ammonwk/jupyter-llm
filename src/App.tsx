import { useState } from 'react';
import { Toaster } from 'react-hot-toast';
import { Variable, FolderOpen, BookTemplate } from 'lucide-react';
import { NotebookHeader } from './components/notebook/NotebookHeader';
import { Notebook } from './components/notebook/Notebook';
import { VariablesSidebar } from './components/notebook/VariablesSidebar';
import { NotebookBrowser } from './components/notebook/NotebookBrowser';
import { TemplateBrowser } from './components/templates/TemplateBrowser';
import { Router } from './components/Router';
import { IconButton } from './components/ui/IconButton';
import { useNotebookStore } from './stores/notebookStore';
import { useAutoSave } from './hooks/useAutoSave';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';

function App() {
  const [showVariables, setShowVariables] = useState(false);
  const [showBrowser, setShowBrowser] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const { loadNotebook, createNewNotebook } = useNotebookStore();
  
  // Enable auto-save with 3 second delay
  useAutoSave(3000);
  
  // Enable keyboard shortcuts
  useKeyboardShortcuts();

  const handleNotebookSelect = async (id: string) => {
    await loadNotebook(id);
    setShowBrowser(false);
  };

  const handleNewNotebook = () => {
    createNewNotebook();
    setShowBrowser(false);
  };

  return (
    <Router>
      <div className="min-h-screen bg-gray-50">
        <NotebookHeader />
        
        <div className="relative flex">
          {/* Notebook Browser Sidebar */}
          {showBrowser && (
            <div className="w-80 border-r border-gray-200 bg-white">
              <NotebookBrowser 
                onNotebookSelect={handleNotebookSelect}
                onNewNotebook={handleNewNotebook}
              />
            </div>
          )}
          
          {/* Main content */}
          <div className="flex-1">
            <Notebook />
          </div>
          
          {/* Variables Sidebar */}
          <VariablesSidebar 
            isOpen={showVariables} 
            onClose={() => setShowVariables(false)} 
          />
          
          {/* Template Browser Modal */}
          {showTemplates && (
            <TemplateBrowser onClose={() => setShowTemplates(false)} />
          )}
          
          {/* Floating action buttons */}
          <div className="fixed bottom-6 right-6 flex flex-col gap-3">
            <IconButton 
              variant="secondary" 
              size="lg"
              onClick={() => setShowTemplates(true)}
              title="Browse templates"
            >
              <BookTemplate className="h-5 w-5" />
            </IconButton>
            
            {!showBrowser && (
              <IconButton 
                variant="secondary" 
                size="lg"
                onClick={() => setShowBrowser(true)}
                title="Browse notebooks"
              >
                <FolderOpen className="h-5 w-5" />
              </IconButton>
            )}
            
            {!showVariables && (
              <IconButton 
                variant="primary" 
                size="lg"
                onClick={() => setShowVariables(true)}
                title="Show variables"
              >
                <Variable className="h-5 w-5" />
              </IconButton>
            )}
          </div>
        </div>
        
        <Toaster 
          position="bottom-right"
          toastOptions={{
            duration: 3000,
            style: {
              background: '#363636',
              color: '#fff',
            },
          }}
        />
      </div>
    </Router>
  );
}

export default App;