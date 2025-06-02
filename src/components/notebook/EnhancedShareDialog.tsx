import React, { useState, useEffect } from 'react';
import { 
  Link, 
  Copy, 
  Check, 
  Globe, 
  Lock, 
  Users, 
  Clock, 
  Mail,
  QrCode,
  Code2,
  Shield,
  Eye
} from 'lucide-react';
import * as Dialog from '@radix-ui/react-dialog';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';
import { useNotebookStore } from '../../stores/notebookStore';
import { cn } from '../../utils/cn';
import toast from 'react-hot-toast';

interface ShareDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

type SharePermission = 'view' | 'comment' | 'edit';
type ShareExpiry = 'never' | '24h' | '7d' | '30d';

interface ShareSettings {
  permission: SharePermission;
  expiry: ShareExpiry;
  requireAuth: boolean;
  allowDownload: boolean;
}

export const EnhancedShareDialog: React.FC<ShareDialogProps> = ({ isOpen, onClose }) => {
  const { notebookId, notebookName, isPublic, updateNotebookMeta, saveNotebook } = useNotebookStore();
  const [copied, setCopied] = useState(false);
  const [copiedEmbed, setCopiedEmbed] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [activeTab, setActiveTab] = useState<'link' | 'email' | 'embed'>('link');
  const [shareSettings, setShareSettings] = useState<ShareSettings>({
    permission: 'view',
    expiry: 'never',
    requireAuth: false,
    allowDownload: true
  });
  const [email, setEmail] = useState('');
  const [emailMessage, setEmailMessage] = useState('');
  const [showQR, setShowQR] = useState(false);

  const shareUrl = notebookId ? `${window.location.origin}/shared/${notebookId}` : '';
  const shareUrlWithParams = `${shareUrl}?permission=${shareSettings.permission}&expiry=${shareSettings.expiry}`;

  const embedCode = `<iframe 
  src="${shareUrl}?embed=true" 
  width="100%" 
  height="600" 
  frameborder="0"
  title="${notebookName}"
></iframe>`;

  useEffect(() => {
    // Reset copied state when dialog opens/closes
    setCopied(false);
    setCopiedEmbed(false);
  }, [isOpen]);

  const handleTogglePublic = async () => {
    if (!notebookId) return;
    
    setIsUpdating(true);
    try {
      updateNotebookMeta({ isPublic: !isPublic });
      await saveNotebook();
      toast.success(isPublic ? 'Notebook is now private' : 'Notebook is now public');
    } catch (error) {
      console.error('Failed to update sharing settings:', error);
      toast.error('Failed to update sharing settings');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrlWithParams);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast.success('Link copied to clipboard');
    } catch (error) {
      console.error('Failed to copy link:', error);
      toast.error('Failed to copy link');
    }
  };

  const handleCopyEmbed = async () => {
    try {
      await navigator.clipboard.writeText(embedCode);
      setCopiedEmbed(true);
      setTimeout(() => setCopiedEmbed(false), 2000);
      toast.success('Embed code copied to clipboard');
    } catch (error) {
      console.error('Failed to copy embed code:', error);
      toast.error('Failed to copy embed code');
    }
  };

  const handleSendEmail = async () => {
    // In a real app, this would call an API endpoint
    const subject = `Check out my notebook: ${notebookName}`;
    const body = `${emailMessage}\n\nView the notebook here: ${shareUrlWithParams}`;
    const mailtoLink = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.open(mailtoLink);
  };

  const getExpiryLabel = (expiry: ShareExpiry) => {
    switch (expiry) {
      case 'never': return 'Never expires';
      case '24h': return 'Expires in 24 hours';
      case '7d': return 'Expires in 7 days';
      case '30d': return 'Expires in 30 days';
    }
  };

  const getPermissionIcon = (permission: SharePermission) => {
    switch (permission) {
      case 'view': return Eye;
      case 'comment': return Users;
      case 'edit': return Shield;
    }
  };

  const tabs = [
    { id: 'link' as const, label: 'Share Link', icon: Link },
    { id: 'email' as const, label: 'Email', icon: Mail },
    { id: 'embed' as const, label: 'Embed', icon: Code2 }
  ];

  return (
    <Dialog.Root open={isOpen} onOpenChange={onClose}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/50 z-50" />
        <Dialog.Content className="fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-hidden z-50">
          <div className="p-6 border-b border-gray-200">
            <Dialog.Title className="text-lg font-semibold flex items-center gap-2">
              <Link className="h-5 w-5" />
              Share "{notebookName}"
            </Dialog.Title>
          </div>

          <div className="p-6 overflow-y-auto">
            {/* Public/Private toggle */}
            <div className="flex items-center justify-between p-4 border rounded-lg mb-6">
              <div className="flex items-center gap-3">
                {isPublic ? (
                  <Globe className="h-6 w-6 text-green-600" />
                ) : (
                  <Lock className="h-6 w-6 text-gray-600" />
                )}
                <div>
                  <p className="font-medium">
                    {isPublic ? 'Public Notebook' : 'Private Notebook'}
                  </p>
                  <p className="text-sm text-gray-600">
                    {isPublic 
                      ? 'Anyone with the link can access'
                      : 'Only you can access this notebook'
                    }
                  </p>
                </div>
              </div>
              <Button
                variant={isPublic ? "danger" : "primary"}
                onClick={handleTogglePublic}
                disabled={isUpdating || !notebookId}
              >
                {isUpdating ? 'Updating...' : isPublic ? 'Make Private' : 'Make Public'}
              </Button>
            </div>

            {isPublic && notebookId && (
              <>
                {/* Tabs */}
                <div className="flex gap-1 mb-6 border-b border-gray-200">
                  {tabs.map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={cn(
                        'flex items-center gap-2 px-4 py-2 text-sm font-medium transition-colors border-b-2',
                        activeTab === tab.id
                          ? 'border-blue-600 text-blue-600'
                          : 'border-transparent text-gray-600 hover:text-gray-900'
                      )}
                    >
                      <tab.icon className="h-4 w-4" />
                      {tab.label}
                    </button>
                  ))}
                </div>

                {/* Tab content */}
                {activeTab === 'link' && (
                  <div className="space-y-6">
                    {/* Share settings */}
                    <div className="space-y-4">
                      <h3 className="font-medium text-gray-900">Share Settings</h3>
                      
                      {/* Permission level */}
                      <div>
                        <label className="text-sm font-medium text-gray-700 mb-2 block">
                          Permission Level
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                          {(['view', 'comment', 'edit'] as SharePermission[]).map((perm) => {
                            const Icon = getPermissionIcon(perm);
                            return (
                              <button
                                key={perm}
                                onClick={() => setShareSettings({ ...shareSettings, permission: perm })}
                                className={cn(
                                  'flex items-center gap-2 p-3 rounded-lg border transition-colors',
                                  shareSettings.permission === perm
                                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                                    : 'border-gray-300 hover:border-gray-400'
                                )}
                              >
                                <Icon className="h-4 w-4" />
                                <span className="capitalize">{perm}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Expiry */}
                      <div>
                        <label className="text-sm font-medium text-gray-700 mb-2 block">
                          Link Expiration
                        </label>
                        <select
                          value={shareSettings.expiry}
                          onChange={(e) => setShareSettings({ 
                            ...shareSettings, 
                            expiry: e.target.value as ShareExpiry 
                          })}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md"
                        >
                          <option value="never">Never expires</option>
                          <option value="24h">24 hours</option>
                          <option value="7d">7 days</option>
                          <option value="30d">30 days</option>
                        </select>
                      </div>

                      {/* Additional options */}
                      <div className="space-y-3">
                        <label className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={shareSettings.requireAuth}
                            onChange={(e) => setShareSettings({ 
                              ...shareSettings, 
                              requireAuth: e.target.checked 
                            })}
                            className="rounded border-gray-300"
                          />
                          <span className="text-sm text-gray-700">
                            Require sign-in to view
                          </span>
                        </label>
                        
                        <label className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={shareSettings.allowDownload}
                            onChange={(e) => setShareSettings({ 
                              ...shareSettings, 
                              allowDownload: e.target.checked 
                            })}
                            className="rounded border-gray-300"
                          />
                          <span className="text-sm text-gray-700">
                            Allow viewers to download
                          </span>
                        </label>
                      </div>
                    </div>

                    {/* Share link */}
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-gray-700 flex items-center justify-between">
                        Share Link
                        <button
                          onClick={() => setShowQR(!showQR)}
                          className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1"
                        >
                          <QrCode className="h-3 w-3" />
                          {showQR ? 'Hide' : 'Show'} QR Code
                        </button>
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={shareUrlWithParams}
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
                      
                      {/* QR Code placeholder */}
                      {showQR && (
                        <div className="mt-4 p-4 bg-gray-50 rounded-lg text-center">
                          <div className="w-32 h-32 bg-gray-200 mx-auto mb-2 rounded flex items-center justify-center">
                            <QrCode className="h-16 w-16 text-gray-400" />
                          </div>
                          <p className="text-xs text-gray-600">QR code for easy mobile sharing</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {activeTab === 'email' && (
                  <div className="space-y-4">
                    <div>
                      <label className="text-sm font-medium text-gray-700 mb-1 block">
                        Email Address
                      </label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="recipient@example.com"
                        className="w-full px-3 py-2 border border-gray-300 rounded-md"
                      />
                    </div>
                    
                    <div>
                      <label className="text-sm font-medium text-gray-700 mb-1 block">
                        Message (optional)
                      </label>
                      <textarea
                        value={emailMessage}
                        onChange={(e) => setEmailMessage(e.target.value)}
                        placeholder="Add a personal message..."
                        rows={3}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md"
                      />
                    </div>
                    
                    <Button
                      onClick={handleSendEmail}
                      disabled={!email}
                      className="w-full"
                    >
                      <Mail className="h-4 w-4 mr-2" />
                      Send Email Invitation
                    </Button>
                  </div>
                )}

                {activeTab === 'embed' && (
                  <div className="space-y-4">
                    <div>
                      <label className="text-sm font-medium text-gray-700 mb-2 block">
                        Embed Code
                      </label>
                      <div className="relative">
                        <pre className="p-3 bg-gray-900 text-gray-100 rounded-md text-sm overflow-x-auto">
                          <code>{embedCode}</code>
                        </pre>
                        <IconButton
                          variant="secondary"
                          onClick={handleCopyEmbed}
                          className="absolute top-2 right-2"
                          title="Copy embed code"
                        >
                          {copiedEmbed ? (
                            <Check className="h-4 w-4 text-green-600" />
                          ) : (
                            <Copy className="h-4 w-4" />
                          )}
                        </IconButton>
                      </div>
                    </div>
                    
                    <div className="p-3 bg-blue-50 rounded-lg">
                      <p className="text-sm text-blue-800">
                        <strong>Note:</strong> The embedded notebook will be view-only and 
                        responsive to fit within your container.
                      </p>
                    </div>
                    
                    <div>
                      <h4 className="text-sm font-medium text-gray-700 mb-2">Preview</h4>
                      <div className="border border-gray-300 rounded-lg overflow-hidden">
                        <div className="bg-gray-100 p-4">
                          <div className="bg-white rounded shadow-sm p-4">
                            <div className="flex items-center gap-2 mb-2">
                              <div className="w-3 h-3 bg-red-400 rounded-full" />
                              <div className="w-3 h-3 bg-yellow-400 rounded-full" />
                              <div className="w-3 h-3 bg-green-400 rounded-full" />
                            </div>
                            <div className="space-y-2">
                              <div className="h-2 bg-gray-200 rounded w-3/4" />
                              <div className="h-2 bg-gray-200 rounded w-1/2" />
                              <div className="h-16 bg-gray-100 rounded" />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Share info */}
                <div className="mt-6 p-3 bg-gray-50 rounded-lg flex items-start gap-2">
                  <Clock className="h-4 w-4 text-gray-500 mt-0.5" />
                  <div className="text-sm text-gray-600">
                    <p>Link settings: {shareSettings.permission} access, {getExpiryLabel(shareSettings.expiry).toLowerCase()}</p>
                    {shareSettings.requireAuth && <p>Requires authentication</p>}
                    {!shareSettings.allowDownload && <p>Download disabled</p>}
                  </div>
                </div>
              </>
            )}

            {!isPublic && (
              <div className="text-center py-8">
                <Lock className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600 mb-4">
                  Make your notebook public to share it with others
                </p>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 p-6 border-t border-gray-200">
            <Button variant="secondary" onClick={onClose}>
              Done
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};