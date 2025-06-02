import React, { useEffect } from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../../contexts/ThemeContext';
import { IconButton } from './IconButton';

export const ThemeToggle: React.FC = () => {
  const { theme, toggleTheme } = useTheme();

  // Add keyboard shortcut (Ctrl/Cmd + Shift + T)
  useEffect(() => {
    const handleKeydown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key === 'T') {
        event.preventDefault();
        toggleTheme();
      }
    };

    document.addEventListener('keydown', handleKeydown);
    return () => document.removeEventListener('keydown', handleKeydown);
  }, [toggleTheme]);

  return (
    <IconButton
      title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode (Ctrl+Shift+T)`}
      onClick={toggleTheme}
      variant="ghost"
      className="transition-transform hover:scale-110"
    >
      {theme === 'light' ? (
        <Moon className="h-4 w-4 transition-transform" />
      ) : (
        <Sun className="h-4 w-4 transition-transform" />
      )}
    </IconButton>
  );
};