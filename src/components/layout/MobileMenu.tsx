import React, { useState } from 'react';
import { Menu, X, Play, Save, Share, Download, FolderOpen, User, LogOut, LogIn, Sun, Moon } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';
import { useNotebookStore } from '../../stores/notebookStore';
import { useAuthStore } from '../../stores/authStore';
import { useTheme } from '../../contexts/ThemeContext';
import { Logo } from '../ui/Logo';
import toast from 'react-hot-toast';

interface MobileMenuProps {
  onRunAll?: () => void;
  onSave?: () => void;
  onShare?: () => void;
  onExport?: () => void;
  onToggleSidebar?: () => void;
}

export const MobileMenu: React.FC<MobileMenuProps> = ({
  onRunAll,
  onSave,
  onShare,
  onExport
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const navigate = useNavigate();
  const { cells, isDirty, isSaving, notebookId } = useNotebookStore();
  const { user, isAuthenticated, logout } = useAuthStore();
  const { theme, toggleTheme } = useTheme();

  const handleLogout = async () => {
    await logout();
    toast.success('Logged out successfully');
    navigate('/');
    setIsOpen(false);
  };

  const handleAction = (action: () => void) => {
    action();
    setIsOpen(false);
  };

  return (
    <>
      {/* Menu trigger */}
      <IconButton
        onClick={() => setIsOpen(true)}
        className="md:hidden"
        title="Menu"
      >
        <Menu className="h-5 w-5" />
      </IconButton>

      {/* Mobile menu overlay */}
      {isOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          {/* Backdrop */}
          <div 
            className="absolute inset-0 bg-black/50"
            onClick={() => setIsOpen(false)}
          />
          
          {/* Menu panel */}
          <div className="absolute top-0 right-0 w-80 h-full bg-white dark:bg-gray-800 shadow-xl">
            <div className="flex flex-col h-full">
              {/* Header */}
              <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
                <Logo size="sm" />
                <IconButton
                  onClick={() => setIsOpen(false)}
                  variant="ghost"
                  title="Close menu"
                >
                  <X className="h-5 w-5" />
                </IconButton>
              </div>

              {/* Menu items */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {/* Notebook actions */}
                <div className="space-y-2">
                  <h3 className="text-sm font-medium text-gray-900 dark:text-gray-100 mb-2">Notebook</h3>
                  
                  {onRunAll && (
                    <Button
                      onClick={() => handleAction(onRunAll)}
                      disabled={cells.length === 0}
                      className="w-full justify-start gap-3"
                      variant="ghost"
                    >
                      <Play className="h-4 w-4" />
                      Run All Cells
                    </Button>
                  )}

                  {onSave && (
                    <Button
                      onClick={() => handleAction(onSave)}
                      disabled={isSaving || !isDirty}
                      className="w-full justify-start gap-3"
                      variant="ghost"
                    >
                      <Save className="h-4 w-4" />
                      Save Notebook
                    </Button>
                  )}

                  <Button
                    onClick={() => {
                      navigate('/notebooks');
                      setIsOpen(false);
                    }}
                    className="w-full justify-start gap-3"
                    variant="ghost"
                  >
                    <FolderOpen className="h-4 w-4" />
                    Browse Notebooks
                  </Button>

                  {onShare && (
                    <Button
                      onClick={() => handleAction(onShare)}
                      disabled={!notebookId}
                      className="w-full justify-start gap-3"
                      variant="ghost"
                    >
                      <Share className="h-4 w-4" />
                      Share Notebook
                    </Button>
                  )}

                  {onExport && (
                    <Button
                      onClick={() => handleAction(onExport)}
                      disabled={!notebookId}
                      className="w-full justify-start gap-3"
                      variant="ghost"
                    >
                      <Download className="h-4 w-4" />
                      Export Notebook
                    </Button>
                  )}
                </div>

                {/* Divider */}
                <div className="border-t border-gray-200 dark:border-gray-700" />

                {/* Theme Toggle */}
                <div className="space-y-2">
                  <h3 className="text-sm font-medium text-gray-900 dark:text-gray-100 mb-2">Appearance</h3>
                  <Button
                    onClick={() => {
                      toggleTheme();
                      setIsOpen(false);
                    }}
                    className="w-full justify-start gap-3"
                    variant="ghost"
                  >
                    {theme === 'light' ? (
                      <Moon className="h-4 w-4" />
                    ) : (
                      <Sun className="h-4 w-4" />
                    )}
                    {theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
                  </Button>
                </div>

                {/* Divider */}
                <div className="border-t border-gray-200 dark:border-gray-700" />

                {/* Account */}
                <div className="space-y-2">
                  <h3 className="text-sm font-medium text-gray-900 dark:text-gray-100 mb-2">Account</h3>
                  
                  {isAuthenticated && user ? (
                    <>
                      <div className="flex items-center gap-3 p-2 rounded-md bg-gray-50 dark:bg-gray-700">
                        <User className="h-4 w-4 text-gray-600 dark:text-gray-400" />
                        <span className="text-sm text-gray-900 dark:text-gray-100">{user.username}</span>
                      </div>
                      <Button
                        onClick={handleLogout}
                        className="w-full justify-start gap-3"
                        variant="ghost"
                      >
                        <LogOut className="h-4 w-4" />
                        Logout
                      </Button>
                    </>
                  ) : (
                    <Link to="/login" onClick={() => setIsOpen(false)}>
                      <Button
                        className="w-full justify-start gap-3"
                        variant="ghost"
                      >
                        <LogIn className="h-4 w-4" />
                        Login
                      </Button>
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};