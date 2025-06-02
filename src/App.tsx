import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { NotebookView } from './views/NotebookView';
import { NotebooksView } from './views/NotebooksView';
import { LoginView } from './views/LoginView';
import { SignupView } from './views/SignupView';
import { PublicNotebooksView } from './views/PublicNotebooksView';
import { SharedNotebookView } from './views/SharedNotebookView';
import { ExploreView } from './views/ExploreView';
import { AnalyticsView } from './views/AnalyticsView';
import { useAuthStore } from './stores/authStore';
import { useTheme } from './contexts/ThemeContext';

function App() {
  const { checkAuth } = useAuthStore();
  const { theme } = useTheme();

  useEffect(() => {
    // Check auth status on mount
    checkAuth();
  }, [checkAuth]);

  return (
    <ErrorBoundary>
      <BrowserRouter>
        <div className="min-h-screen bg-gray-50 dark:bg-gray-900 transition-colors">
          <Routes>
            <Route path="/" element={<NotebookView />} />
            <Route path="/notebooks" element={<NotebooksView />} />
            <Route path="/explore" element={<ExploreView />} />
            <Route path="/analytics" element={<AnalyticsView />} />
            <Route path="/login" element={<LoginView />} />
            <Route path="/signup" element={<SignupView />} />
            <Route path="/public" element={<PublicNotebooksView />} />
            <Route path="/shared/:id" element={<SharedNotebookView />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          
          <Toaster 
            position="bottom-right"
            toastOptions={{
              duration: 3000,
              style: {
                background: theme === 'dark' ? '#374151' : '#363636',
                color: theme === 'dark' ? '#f9fafb' : '#fff',
                border: theme === 'dark' ? '1px solid #4b5563' : 'none',
              },
            }}
          />
        </div>
      </BrowserRouter>
    </ErrorBoundary>
  );
}

export default App;