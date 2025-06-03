import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FolderOpen, BookTemplate, Menu } from 'lucide-react';
import { NotebookHeader } from '../components/notebook/NotebookHeader';
import { Notebook } from '../components/notebook/Notebook';
import { VariablesPanel } from '../components/notebook/VariablesPanel';
import { NotebookAnalytics } from '../components/notebook/NotebookAnalytics';
import { TabNavigation, MobileTabNavigation, TabType } from '../components/notebook/TabNavigation';
import { NotebookBrowserSidebar } from '../components/notebook/NotebookBrowserSidebar';
import { TemplateBrowser } from '../components/templates/TemplateBrowser';
import { AppSidebar } from '../components/layout/AppSidebar';
import { CommandPalette } from '../components/ui/CommandPalette';
import { IconButton } from '../components/ui/IconButton';
import { GuestBanner } from '../components/ui/GuestBanner';
import { useNotebookStore } from '../stores/notebookStore';
import { useAuthStore } from '../stores/authStore';
import { useAutoSave } from '../hooks/useAutoSave';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';

export function NotebookView() {
  const [activeTab, setActiveTab] = useState<TabType>('editor');
  const [showBrowser, setShowBrowser] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showSidebar, setShowSidebar] = useState(false);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [searchParams] = useSearchParams();
  const { loadNotebook, createNewNotebook, notebookId, setGuestMode } = useNotebookStore();
  const { isAuthenticated } = useAuthStore();

  // Load sidebar state from localStorage
  useEffect(() => {
    const savedSidebarState = localStorage.getItem('sidebar-open');
    if (savedSidebarState !== null) {
      setShowSidebar(JSON.parse(savedSidebarState));
    }
  }, []);

  // Save sidebar state to localStorage
  useEffect(() => {
    localStorage.setItem('sidebar-open', JSON.stringify(showSidebar));
  }, [showSidebar]);
  
  // Enable auto-save with 3 second delay (only for authenticated users)
  useAutoSave(isAuthenticated ? 3000 : 0);
  
  // Enable keyboard shortcuts
  useKeyboardShortcuts(() => setShowCommandPalette(true));

  // Initialize guest mode based on auth status
  useEffect(() => {
    setGuestMode(!isAuthenticated);
  }, [isAuthenticated, setGuestMode]);

  // Load notebook from URL parameter
  useEffect(() => {
    const notebookParam = searchParams.get('notebook');
    if (notebookParam && notebookParam !== notebookId) {
      loadNotebook(notebookParam);
    }
  }, [searchParams, loadNotebook, notebookId]);

  const handleNotebookSelect = async (id: string) => {
    await loadNotebook(id);
    setShowBrowser(false);
  };

  const handleNewNotebook = () => {
    createNewNotebook();
    setShowBrowser(false);
  };

  return (
    <div className="h-screen flex flex-col">
      <NotebookHeader onToggleSidebar={() => setShowSidebar(true)} />
      <GuestBanner />
      
      {/* Tab Navigation - Hidden on mobile */}
      <div className="hidden lg:block">
        <TabNavigation activeTab={activeTab} onTabChange={setActiveTab} />
      </div>
      
      <div className="flex-1 flex min-h-0">
        {/* Sidebar */}
        <AppSidebar 
          isOpen={showSidebar} 
          onClose={() => setShowSidebar(false)} 
        />
        
        {/* Sidebar toggle for desktop */}
        {!showSidebar && (
          <button
            onClick={() => setShowSidebar(true)}
            className="hidden lg:flex fixed top-4 left-4 z-30 p-2 bg-white border border-gray-200 rounded-md shadow-sm hover:bg-gray-50"
            title="Open sidebar"
          >
            <Menu className="h-4 w-4 text-gray-600" />
          </button>
        )}
        
        {/* Notebook Browser Sidebar */}
        {showBrowser && activeTab === 'editor' && (
          <div className="w-80 flex-shrink-0">
            <NotebookBrowserSidebar 
              onNotebookSelect={handleNotebookSelect}
              onNewNotebook={handleNewNotebook}
              onClose={() => setShowBrowser(false)}
            />
          </div>
        )}
        
        {/* Main content area with tab panels */}
        <div className="flex-1 flex flex-col bg-gray-50 min-h-0 pb-16 lg:pb-0">
          {/* Editor Tab Panel */}
          <div
            role="tabpanel"
            id="editor-panel"
            aria-labelledby="editor-tab"
            hidden={activeTab !== 'editor'}
            className={activeTab === 'editor' ? 'flex-1 flex flex-col min-h-0' : 'hidden'}
          >
            <div className="flex-1 overflow-y-auto">
              <Notebook />
            </div>
          </div>
          
          {/* Variables Tab Panel */}
          <div
            role="tabpanel"
            id="variables-panel"
            aria-labelledby="variables-tab"
            hidden={activeTab !== 'variables'}
            className={activeTab === 'variables' ? 'flex-1 flex flex-col bg-white min-h-0' : 'hidden'}
          >
            <VariablesPanel />
          </div>
          
          {/* Analytics Tab Panel */}
          <div
            role="tabpanel"
            id="analytics-panel"
            aria-labelledby="analytics-tab"
            hidden={activeTab !== 'analytics'}
            className={activeTab === 'analytics' ? 'flex-1 flex flex-col bg-white min-h-0' : 'hidden'}
          >
            <NotebookAnalytics />
          </div>
        </div>
        
        {/* Template Browser Modal */}
        {showTemplates && (
          <TemplateBrowser onClose={() => setShowTemplates(false)} />
        )}
        
        {/* Command Palette */}
        <CommandPalette 
          isOpen={showCommandPalette} 
          onClose={() => setShowCommandPalette(false)} 
        />
        
        {/* Floating action buttons - only show on editor tab */}
        {activeTab === 'editor' && (
          <div className="hidden md:flex fixed bottom-6 right-6 flex-col gap-3">
            <IconButton 
              variant="secondary" 
              size="lg"
              onClick={() => setShowTemplates(true)}
              title="Browse examples"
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
          </div>
        )}
      </div>
      
      {/* Mobile Tab Navigation */}
      <MobileTabNavigation activeTab={activeTab} onTabChange={setActiveTab} />
    </div>
  );
}