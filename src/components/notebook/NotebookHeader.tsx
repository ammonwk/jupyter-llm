import React, { useState } from 'react';
import { Play, Save, Download, Settings, Share, User, LogOut, LogIn, FolderOpen, Minimize2, Maximize2, ChevronDown } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';
import { ThemeToggle } from '../ui/ThemeToggle';
import { HealthStatus } from '../ui/HealthStatus';
import { PythonStatus } from '../ui/PythonStatus';
import { EnhancedShareDialog } from './EnhancedShareDialog';
import { ExportDialog } from './ExportDialog';
import { MobileMenu } from '../layout/MobileMenu';
import { Logo } from '../ui/Logo';
import { useNotebookStore } from '../../stores/notebookStore';
import { useAuthStore } from '../../stores/authStore';
import { ApiService } from '../../services/api';
import { SaveIndicator } from '../ui/LoadingStates';
import { InlineSavePrompt } from '../ui/GuestBanner';
import { SaveProgressModal } from '../ui/SaveProgressModal';
import toast from 'react-hot-toast';

interface NotebookHeaderProps {
  onToggleSidebar?: () => void;
}

export const NotebookHeader: React.FC<NotebookHeaderProps> = ({ onToggleSidebar }) => {
  const [showShareDialog, setShowShareDialog] = useState(false);
  const [showExportDialog, setShowExportDialog] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const navigate = useNavigate();
  
  const { 
    notebookName, 
    notebookId,
    cells, 
    executeCells, 
    saveNotebook, 
    isDirty, 
    isSaving, 
    lastSaved,
    foldAllCells,
    unfoldAllCells,
    foldCellsByType,
    foldCompletedCells,
    isGuestMode
  } = useNotebookStore();
  
  const { user, isAuthenticated, logout } = useAuthStore();

  const handleRunAll = async () => {
    const executableCells = cells
      .filter(cell => cell.type === 'prompt' || cell.type === 'code')
      .map(cell => cell.id);
    await executeCells(executableCells);
  };

  const handleSave = async () => {
    if (isGuestMode) {
      setShowSaveModal(true);
    } else {
      await saveNotebook();
    }
  };

  const handleLogout = async () => {
    await logout();
    toast.success('Logged out successfully');
    navigate('/');
  };

  const handleExport = async (options: {
    format: 'json' | 'pdf' | 'csv' | 'ipynb';
    includeOutputs: boolean;
    includeVariables: boolean;
    title?: string;
  }) => {
    if (!notebookId) {
      toast.error('Please save the notebook before exporting');
      return;
    }

    setIsExporting(true);
    try {
      await ApiService.exportNotebook(notebookId, options);
      toast.success(`Notebook exported as ${options.format.toUpperCase()}`);
      setShowExportDialog(false);
    } catch (error) {
      console.error('Export failed:', error);
      toast.error('Failed to export notebook. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 md:px-6 py-4 transition-colors">
      <div className="flex items-center justify-between">
        {/* Left side - Mobile logo + notebook info */}
        <div className="flex items-center gap-2 md:gap-4 min-w-0 flex-1">
          <div className="md:hidden">
            <Logo size="sm" showText={false} />
          </div>
          
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 md:gap-4">
              <h1 className="text-lg md:text-xl font-semibold text-gray-900 dark:text-gray-100 truncate">
                {notebookName}
              </h1>
              <span className="hidden sm:inline text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">
                {cells.length} cells
              </span>
            </div>
            
            {/* Status indicators - stacked on mobile */}
            <div className="flex flex-wrap items-center gap-2 mt-1 md:mt-0">
              {isGuestMode ? (
                <InlineSavePrompt />
              ) : (
                <>
                  {isSaving && (
                    <span className="text-xs md:text-sm text-blue-600 font-medium">
                      Saving...
                    </span>
                  )}
                  {isDirty && !isSaving && (
                    <span className="text-xs md:text-sm text-orange-600 font-medium">
                      Auto-save pending
                    </span>
                  )}
                  {lastSaved && !isDirty && !isSaving && (
                    <span className="text-xs md:text-sm text-green-600">
                      Saved {new Date(lastSaved).toLocaleTimeString()}
                    </span>
                  )}
                </>
              )}
              <div className="hidden md:flex items-center gap-2">
                <HealthStatus />
                <PythonStatus />
              </div>
            </div>
          </div>
        </div>
        
        {/* Right side - Desktop actions + Mobile menu */}
        <div className="flex items-center gap-2">
          {/* Desktop actions */}
          <div className="hidden md:flex items-center gap-2">
            <Button
              variant="primary"
              onClick={handleRunAll}
              className="gap-2"
              disabled={cells.length === 0}
            >
              <Play className="h-4 w-4" />
              Run All
            </Button>
            
            {/* Fold Controls Dropdown */}
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <Button
                  variant="secondary"
                  className="gap-2"
                  disabled={cells.length === 0}
                  title="Fold options"
                >
                  <Minimize2 className="h-4 w-4" />
                  Fold
                  <ChevronDown className="h-3 w-3" />
                </Button>
              </DropdownMenu.Trigger>
              
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  className="min-w-[180px] bg-white dark:bg-gray-800 rounded-md shadow-lg border border-gray-200 dark:border-gray-700 p-1 z-50"
                  sideOffset={5}
                >
                  <DropdownMenu.Item
                    className="text-sm px-3 py-2 outline-none cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-700 dark:text-gray-200 rounded flex items-center gap-2"
                    onClick={foldAllCells}
                  >
                    <Minimize2 className="h-4 w-4" />
                    Fold All Cells
                  </DropdownMenu.Item>
                  
                  <DropdownMenu.Item
                    className="text-sm px-3 py-2 outline-none cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-700 dark:text-gray-200 rounded flex items-center gap-2"
                    onClick={unfoldAllCells}
                  >
                    <Maximize2 className="h-4 w-4" />
                    Unfold All Cells
                  </DropdownMenu.Item>
                  
                  <DropdownMenu.Separator className="h-px bg-gray-200 dark:bg-gray-600 my-1" />
                  
                  <DropdownMenu.Item
                    className="text-sm px-3 py-2 outline-none cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-700 dark:text-gray-200 rounded flex items-center gap-2"
                    onClick={() => foldCellsByType('markdown')}
                  >
                    <Minimize2 className="h-4 w-4" />
                    Fold Markdown Cells
                  </DropdownMenu.Item>
                  
                  <DropdownMenu.Item
                    className="text-sm px-3 py-2 outline-none cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-700 dark:text-gray-200 rounded flex items-center gap-2"
                    onClick={() => foldCellsByType('prompt')}
                  >
                    <Minimize2 className="h-4 w-4" />
                    Fold Prompt Cells
                  </DropdownMenu.Item>
                  
                  <DropdownMenu.Item
                    className="text-sm px-3 py-2 outline-none cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-700 dark:text-gray-200 rounded flex items-center gap-2"
                    onClick={() => foldCellsByType('code')}
                  >
                    <Minimize2 className="h-4 w-4" />
                    Fold Code Cells
                  </DropdownMenu.Item>
                  
                  <DropdownMenu.Separator className="h-px bg-gray-200 dark:bg-gray-600 my-1" />
                  
                  <DropdownMenu.Item
                    className="text-sm px-3 py-2 outline-none cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-700 dark:text-gray-200 rounded flex items-center gap-2"
                    onClick={foldCompletedCells}
                  >
                    <Minimize2 className="h-4 w-4" />
                    Fold Completed Cells
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
            
            <div className="flex items-center gap-2">
              <IconButton 
                title="Save notebook"
                onClick={handleSave}
                disabled={isSaving || !isDirty}
              >
                <Save className="h-4 w-4" />
              </IconButton>
              <SaveIndicator 
                isSaving={isSaving} 
                lastSaved={lastSaved}
                className="hidden lg:flex"
              />
            </div>

            <IconButton 
              title={isGuestMode ? "Sign up to share notebooks" : "Share notebook"}
              onClick={() => isGuestMode ? setShowSaveModal(true) : setShowShareDialog(true)}
              disabled={!notebookId && !isGuestMode}
            >
              <Share className="h-4 w-4" />
            </IconButton>
            
            <IconButton 
              title={isGuestMode ? "Sign up to export notebooks" : "Export notebook"}
              onClick={() => isGuestMode ? setShowSaveModal(true) : setShowExportDialog(true)}
              disabled={(!notebookId && !isGuestMode) || isExporting}
            >
              <Download className="h-4 w-4" />
            </IconButton>

            <IconButton 
              title="Browse notebooks"
              onClick={() => navigate('/notebooks')}
            >
              <FolderOpen className="h-4 w-4" />
            </IconButton>
            
            <ThemeToggle />
            
            <IconButton title="Settings">
              <Settings className="h-4 w-4" />
            </IconButton>
            
            <div className="ml-4 pl-4 border-l border-gray-200 dark:border-gray-700 flex items-center gap-2">
              {isAuthenticated && user ? (
                <>
                  <div className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                    <User className="h-4 w-4" />
                    <span>{user.username}</span>
                  </div>
                  <IconButton 
                    title="Logout"
                    onClick={handleLogout}
                    variant="ghost"
                  >
                    <LogOut className="h-4 w-4" />
                  </IconButton>
                </>
              ) : (
                <Link to="/login">
                  <Button variant="ghost" size="sm" className="gap-2">
                    <LogIn className="h-4 w-4" />
                    Login
                  </Button>
                </Link>
              )}
            </div>
          </div>

          {/* Mobile menu */}
          <MobileMenu
            onRunAll={handleRunAll}
            onSave={handleSave}
            onShare={() => setShowShareDialog(true)}
            onExport={() => setShowExportDialog(true)}
            onToggleSidebar={onToggleSidebar}
          />
        </div>

        <EnhancedShareDialog 
          isOpen={showShareDialog}
          onClose={() => setShowShareDialog(false)}
        />
        
        <ExportDialog
          isOpen={showExportDialog}
          onClose={() => setShowExportDialog(false)}
          onExport={handleExport}
          notebookName={notebookName}
          isExporting={isExporting}
        />
        
        <SaveProgressModal
          isOpen={showSaveModal}
          onClose={() => setShowSaveModal(false)}
        />
      </div>
    </div>
  );
};