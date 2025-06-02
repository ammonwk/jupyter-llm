import React, { useEffect, useState } from 'react';
import { Loader2, AlertCircle, Code } from 'lucide-react';
import { pyodideService } from '../../services/pyodide';
import { cn } from '../../utils/cn';

export const PythonStatus: React.FC = () => {
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Check initial status
    setStatus(pyodideService.getLoadingStatus());

    // Monitor status changes
    const interval = setInterval(() => {
      const currentStatus = pyodideService.getLoadingStatus();
      setStatus(currentStatus);
    }, 500);

    return () => clearInterval(interval);
  }, []);

  // Auto-initialize when a code cell is present
  useEffect(() => {
    if (status === 'idle') {
      // Check if there are any code cells
      const hasCodeCells = document.querySelector('[data-cell-type="code"]');
      if (hasCodeCells) {
        pyodideService.initialize().catch(err => {
          setError(err.message);
          setStatus('error');
        });
      }
    }
  }, [status]);

  if (status === 'idle') return null;

  return (
    <div 
      className={cn(
        'flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium',
        'transition-all duration-300',
        status === 'loading' && 'bg-yellow-100 text-yellow-800',
        status === 'ready' && 'bg-green-100 text-green-800',
        status === 'error' && 'bg-red-100 text-red-800'
      )}
      title={error || 'Python runtime status'}
    >
      {status === 'loading' && (
        <>
          <Loader2 className="h-3 w-3 animate-spin" />
          <span>Loading Python...</span>
        </>
      )}
      {status === 'ready' && (
        <>
          <Code className="h-3 w-3" />
          <span>Python Ready</span>
        </>
      )}
      {status === 'error' && (
        <>
          <AlertCircle className="h-3 w-3" />
          <span>Python Error</span>
        </>
      )}
    </div>
  );
};