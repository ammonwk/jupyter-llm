import { Info, Save, UserPlus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from './Button';
import { useNotebookStore } from '../../stores/notebookStore';
import { useAuthStore } from '../../stores/authStore';

export function GuestBanner() {
  const { isGuestMode, isDirty } = useNotebookStore();
  const { isAuthenticated } = useAuthStore();

  if (!isGuestMode || isAuthenticated) return null;

  return (
    <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 border-b border-blue-200 dark:border-blue-800">
      <div className="max-w-7xl mx-auto px-4 py-3">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-sm">
            <Info className="h-5 w-5 text-blue-600 dark:text-blue-400 flex-shrink-0" />
            <p className="text-gray-700 dark:text-gray-300">
              <span className="font-medium">You're in guest mode.</span>
              {' '}
              {isDirty ? (
                <span>Your changes will be lost when you refresh. Create an account to save your work!</span>
              ) : (
                <span>Explore freely! Create an account when you're ready to save your notebooks.</span>
              )}
            </p>
          </div>
          
          <div className="flex items-center gap-2">
            <Link to="/signup">
              <Button size="sm" variant="primary" className="gap-2">
                <UserPlus className="h-4 w-4" />
                Sign Up Free
              </Button>
            </Link>
            <Link to="/login">
              <Button size="sm" variant="secondary">
                Login
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export function InlineSavePrompt() {
  const { isGuestMode } = useNotebookStore();
  const { isAuthenticated } = useAuthStore();

  if (!isGuestMode || isAuthenticated) return null;

  return (
    <div className="inline-flex items-center gap-2 ml-3 text-sm">
      <Save className="h-4 w-4 text-gray-400" />
      <span className="text-gray-500 dark:text-gray-400">
        <Link to="/signup" className="text-blue-600 dark:text-blue-400 hover:underline">
          Sign up
        </Link>
        {' '}to save
      </span>
    </div>
  );
}