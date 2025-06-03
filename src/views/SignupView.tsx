import { SignupForm } from '../components/auth/SignupForm';
import { Link } from 'react-router-dom';
import { Logo } from '../components/ui/Logo';
import { useNotebookStore } from '../stores/notebookStore';
import { Info } from 'lucide-react';

export function SignupView() {
  const { isDirty, isGuestMode } = useNotebookStore();
  
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 px-4">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <Link to="/" className="flex justify-center mb-8">
          <Logo size="md" />
        </Link>
        
        {isDirty && isGuestMode && (
          <div className="mb-4 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
            <div className="flex gap-3">
              <Info className="h-5 w-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-blue-700 dark:text-blue-300">
                Don't worry! Your notebook will be saved automatically after you sign up.
              </p>
            </div>
          </div>
        )}
        
        <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10">
          <SignupForm />
        </div>
        
        <p className="mt-4 text-center text-sm text-gray-600">
          Or{' '}
          <Link to="/" className="font-medium text-blue-600 hover:text-blue-500">
            continue as guest
          </Link>
        </p>
      </div>
    </div>
  );
}