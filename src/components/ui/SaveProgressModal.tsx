import { Save, UserPlus, Zap } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from './Button';
import * as Dialog from '@radix-ui/react-dialog';

interface SaveProgressModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SaveProgressModal({ isOpen, onClose }: SaveProgressModalProps) {
  return (
    <Dialog.Root open={isOpen} onOpenChange={onClose}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/50 z-50" />
        <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white dark:bg-gray-800 rounded-lg shadow-xl p-6 w-full max-w-md z-50">
          <div className="text-center">
            <div className="flex justify-center mb-4">
              <div className="relative">
                <Save className="h-12 w-12 text-blue-600 dark:text-blue-400" />
                <UserPlus className="h-6 w-6 text-white bg-blue-600 rounded-full p-1 absolute -bottom-1 -right-1" />
              </div>
            </div>
            
            <Dialog.Title className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-2">
              Save Your Progress
            </Dialog.Title>
            
            <Dialog.Description className="text-gray-600 dark:text-gray-400 mb-6">
              Create a free account to save your notebooks, access them from anywhere, and unlock all features.
            </Dialog.Description>
            
            <div className="space-y-3 mb-6">
              <div className="flex items-start gap-3 text-left">
                <Zap className="h-5 w-5 text-yellow-500 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-gray-900 dark:text-gray-100">Unlimited Notebooks</p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Create and save as many notebooks as you need</p>
                </div>
              </div>
              
              <div className="flex items-start gap-3 text-left">
                <Zap className="h-5 w-5 text-yellow-500 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-gray-900 dark:text-gray-100">Share & Collaborate</p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Share notebooks with others or make them public</p>
                </div>
              </div>
              
              <div className="flex items-start gap-3 text-left">
                <Zap className="h-5 w-5 text-yellow-500 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-gray-900 dark:text-gray-100">Version History</p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Track changes and revert to previous versions</p>
                </div>
              </div>
            </div>
            
            <div className="flex gap-3">
              <Link to="/signup" className="flex-1">
                <Button variant="primary" className="w-full gap-2">
                  <UserPlus className="h-4 w-4" />
                  Sign Up Free
                </Button>
              </Link>
              
              <Dialog.Close asChild>
                <Button variant="secondary" className="flex-1">
                  Continue as Guest
                </Button>
              </Dialog.Close>
            </div>
            
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-4">
              Already have an account?{' '}
              <Link to="/login" className="text-blue-600 dark:text-blue-400 hover:underline">
                Log in
              </Link>
            </p>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}