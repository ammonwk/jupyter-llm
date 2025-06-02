import { SignupForm } from '../components/auth/SignupForm';
import { Link } from 'react-router-dom';
import { Logo } from '../components/ui/Logo';

export function SignupView() {
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 px-4">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <Link to="/" className="flex justify-center mb-8">
          <Logo size="md" />
        </Link>
        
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