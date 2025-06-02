import React, { useState } from 'react';
import { Link, Copy, Check, Globe, Lock } from 'lucide-react';
import * as Dialog from '@radix-ui/react-dialog';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';
import { useNotebookStore } from '../../stores/notebookStore';
// import { cn } from '../../utils/cn';

interface ShareDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ShareDialog: React.FC<ShareDialogProps> = ({ isOpen, onClose }) => {
  const { notebookId, notebookName, isPublic, updateNotebookMeta, saveNotebook } = useNotebookStore();
  const [copied, setCopied] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  const shareUrl = notebookId ? `${window.location.origin}/shared/${notebookId}` : '';

  const handleTogglePublic = async () => {
    if (!notebookId) return;
    
    setIsUpdating(true);
    try {
      updateNotebookMeta({ isPublic: !isPublic });
      await saveNotebook();
    } catch (error) {
      console.error('Failed to update sharing settings:', error);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Failed to copy link:', error);
    }
  };

  return (
    <Dialog.Root open={isOpen} onOpenChange={onClose}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/50 z-50" />
        <Dialog.Content className="fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-white rounded-lg shadow-xl p-6 w-full max-w-md z-50">
          <Dialog.Title className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Link className="h-5 w-5" />
            Share Notebook
          </Dialog.Title>

          <div className="space-y-4">
            {/* Notebook info */}
            <div className="p-3 bg-gray-50 rounded-lg">
              <h3 className="font-medium text-gray-900 truncate">{notebookName}</h3>
              <p className="text-sm text-gray-600 mt-1">
                {isPublic ? 'Anyone with the link can view' : 'Private notebook'}
              </p>
            </div>

            {/* Public/Private toggle */}
            <div className="flex items-center justify-between p-3 border rounded-lg">
              <div className="flex items-center gap-3">
                {isPublic ? (
                  <Globe className="h-5 w-5 text-green-600" />
                ) : (
                  <Lock className="h-5 w-5 text-gray-600" />
                )}
                <div>
                  <p className="font-medium text-sm">
                    {isPublic ? 'Public' : 'Private'}
                  </p>
                  <p className="text-xs text-gray-600">
                    {isPublic 
                      ? 'Visible to anyone with the link'
                      : 'Only you can access this notebook'
                    }
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                variant={isPublic ? "danger" : "primary"}
                onClick={handleTogglePublic}
                disabled={isUpdating || !notebookId}
              >
                {isUpdating ? 'Updating...' : isPublic ? 'Make Private' : 'Make Public'}
              </Button>
            </div>

            {/* Share link */}
            {isPublic && notebookId && (
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">
                  Share Link
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={shareUrl}
                    readOnly
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-md bg-gray-50 text-sm font-mono"
                  />
                  <IconButton
                    variant="secondary"
                    onClick={handleCopyLink}
                    title="Copy link"
                  >
                    {copied ? (
                      <Check className="h-4 w-4 text-green-600" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </IconButton>
                </div>
                {copied && (
                  <p className="text-sm text-green-600">Link copied to clipboard!</p>
                )}
              </div>
            )}

            {/* Info about sharing */}
            <div className="p-3 bg-blue-50 rounded-lg">
              <p className="text-sm text-blue-800">
                <strong>Note:</strong> Shared notebooks are view-only. Viewers can see and copy 
                your notebook but cannot edit the original.
              </p>
            </div>
          </div>

          <div className="flex justify-end gap-2 mt-6">
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};