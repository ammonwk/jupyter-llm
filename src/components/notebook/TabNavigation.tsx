import React from 'react';
import { FileText, Variable, BarChart2 } from 'lucide-react';
import { cn } from '../../utils/cn';

export type TabType = 'editor' | 'variables' | 'analytics';

interface TabNavigationProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  className?: string;
}

interface Tab {
  id: TabType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  shortcut?: string;
}

const tabs: Tab[] = [
  {
    id: 'editor',
    label: 'Editor',
    icon: FileText,
    shortcut: '⌘1'
  },
  {
    id: 'variables',
    label: 'Variables',
    icon: Variable,
    shortcut: '⌘2'
  },
  {
    id: 'analytics',
    label: 'Analytics',
    icon: BarChart2,
    shortcut: '⌘3'
  }
];

export const TabNavigation: React.FC<TabNavigationProps> = ({ 
  activeTab, 
  onTabChange,
  className 
}) => {
  // Handle keyboard navigation
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Tab navigation with arrow keys
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const currentIndex = tabs.findIndex(tab => tab.id === activeTab);
        let newIndex: number;
        
        if (e.key === 'ArrowLeft') {
          newIndex = currentIndex - 1;
          if (newIndex < 0) newIndex = tabs.length - 1;
        } else {
          newIndex = currentIndex + 1;
          if (newIndex >= tabs.length) newIndex = 0;
        }
        
        onTabChange(tabs[newIndex].id);
        e.preventDefault();
      }
      
      // Direct tab access with Cmd/Ctrl + number
      if ((e.metaKey || e.ctrlKey) && e.key >= '1' && e.key <= '3') {
        const tabIndex = parseInt(e.key) - 1;
        if (tabs[tabIndex]) {
          onTabChange(tabs[tabIndex].id);
          e.preventDefault();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTab, onTabChange]);

  return (
    <div className={cn(
      "border-b border-gray-200 bg-white",
      className
    )}>
      <nav 
        className="flex -mb-px max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"
        role="tablist"
        aria-label="Notebook tabs"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              aria-controls={`${tab.id}-panel`}
              onClick={() => onTabChange(tab.id)}
              className={cn(
                "group relative px-4 py-2 flex items-center gap-2 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2",
                isActive
                  ? "text-blue-600 border-b-2 border-blue-600"
                  : "text-gray-500 hover:text-gray-700 hover:border-gray-300 border-b-2 border-transparent"
              )}
            >
              <Icon className={cn(
                "h-4 w-4 transition-colors",
                isActive ? "text-blue-600" : "text-gray-400 group-hover:text-gray-500"
              )} />
              <span>{tab.label}</span>
              {tab.shortcut && (
                <span className="hidden sm:inline-block ml-1 text-xs text-gray-400">
                  {tab.shortcut}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
};

// Mobile-optimized tab navigation
export const MobileTabNavigation: React.FC<TabNavigationProps> = ({ 
  activeTab, 
  onTabChange 
}) => {
  return (
    <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-40">
      <nav className="flex justify-around">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={cn(
                "flex-1 py-3 flex flex-col items-center gap-1 transition-colors",
                isActive
                  ? "text-blue-600 bg-blue-50"
                  : "text-gray-500 hover:text-gray-700 hover:bg-gray-50"
              )}
            >
              <Icon className="h-5 w-5" />
              <span className="text-xs font-medium">{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};