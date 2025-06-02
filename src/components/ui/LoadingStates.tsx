import React from 'react';
import { motion } from 'framer-motion';
import { Loader2, Satellite } from 'lucide-react';
import { cn } from '../../utils/cn';

interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({ 
  size = 'md', 
  className = '' 
}) => {
  const sizeClasses = {
    sm: 'h-4 w-4',
    md: 'h-6 w-6', 
    lg: 'h-8 w-8'
  };

  return (
    <Loader2 
      className={cn(
        'animate-spin text-blue-600',
        sizeClasses[size],
        className
      )} 
    />
  );
};

interface LoadingOverlayProps {
  message?: string;
  className?: string;
}

export const LoadingOverlay: React.FC<LoadingOverlayProps> = ({ 
  message = 'Loading...', 
  className = '' 
}) => {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className={cn(
        'flex flex-col items-center justify-center min-h-[200px] text-gray-600',
        className
      )}
    >
      <LoadingSpinner size="lg" className="mb-3" />
      <p className="text-sm">{message}</p>
    </motion.div>
  );
};

interface FullPageLoadingProps {
  message?: string;
}

export const FullPageLoading: React.FC<FullPageLoadingProps> = ({ 
  message = 'Loading...' 
}) => {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="text-center"
      >
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
          className="inline-block mb-6"
        >
          <Satellite className="h-12 w-12 text-blue-600" />
        </motion.div>
        <h2 className="text-xl font-semibold text-gray-900 mb-2">Satellyte</h2>
        <p className="text-gray-600">{message}</p>
      </motion.div>
    </div>
  );
};

interface InlineLoadingProps {
  message?: string;
  size?: 'sm' | 'md';
  className?: string;
}

export const InlineLoading: React.FC<InlineLoadingProps> = ({ 
  message = 'Loading...', 
  size = 'sm',
  className = '' 
}) => {
  return (
    <div className={cn('flex items-center gap-2 text-gray-600', className)}>
      <LoadingSpinner size={size} />
      <span className={cn(
        'text-sm',
        size === 'md' && 'text-base'
      )}>
        {message}
      </span>
    </div>
  );
};

interface ButtonLoadingProps {
  isLoading: boolean;
  children: React.ReactNode;
  className?: string;
}

export const ButtonLoading: React.FC<ButtonLoadingProps> = ({ 
  isLoading, 
  children, 
  className = '' 
}) => {
  return (
    <div className={cn('flex items-center gap-2', className)}>
      {isLoading && <LoadingSpinner size="sm" />}
      {children}
    </div>
  );
};

interface SaveIndicatorProps {
  isSaving: boolean;
  lastSaved?: number | null;
  className?: string;
}

export const SaveIndicator: React.FC<SaveIndicatorProps> = ({ 
  isSaving, 
  lastSaved, 
  className = '' 
}) => {
  const formatLastSaved = (timestamp: number) => {
    const now = Date.now();
    const diff = now - timestamp;
    
    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    return new Date(timestamp).toLocaleDateString();
  };

  return (
    <div className={cn('flex items-center gap-2 text-xs text-gray-500', className)}>
      {isSaving ? (
        <>
          <LoadingSpinner size="sm" />
          <span>Saving...</span>
        </>
      ) : lastSaved ? (
        <span>Saved {formatLastSaved(lastSaved)}</span>
      ) : (
        <span>Not saved</span>
      )}
    </div>
  );
};

// Skeleton components for consistent loading states
export const TableRowSkeleton: React.FC<{ columns: number }> = ({ columns }) => (
  <tr className="animate-pulse">
    {Array.from({ length: columns }).map((_, i) => (
      <td key={i} className="px-4 py-3">
        <div className="h-4 bg-gray-200 rounded"></div>
      </td>
    ))}
  </tr>
);

export const CardSkeleton: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={cn('animate-pulse', className)}>
    <div className="bg-white rounded-lg border p-6 space-y-4">
      <div className="h-4 bg-gray-200 rounded w-3/4"></div>
      <div className="space-y-2">
        <div className="h-3 bg-gray-200 rounded"></div>
        <div className="h-3 bg-gray-200 rounded w-5/6"></div>
      </div>
      <div className="flex space-x-2">
        <div className="h-6 bg-gray-200 rounded px-3 py-1 w-16"></div>
        <div className="h-6 bg-gray-200 rounded px-3 py-1 w-20"></div>
      </div>
    </div>
  </div>
);

// Hook for consistent loading states
export const useLoadingState = (initialState = false) => {
  const [isLoading, setIsLoading] = React.useState(initialState);
  
  const withLoading = React.useCallback(
    async (asyncFn: () => Promise<any>): Promise<any> => {
      setIsLoading(true);
      try {
        const result = await asyncFn();
        return result;
      } catch (error) {
        throw error; // Re-throw to let caller handle
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  return {
    isLoading,
    setIsLoading,
    withLoading
  };
};