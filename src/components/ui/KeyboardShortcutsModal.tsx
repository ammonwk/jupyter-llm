import React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X, Command } from 'lucide-react';
import { IconButton } from './IconButton';
import { motion } from 'framer-motion';

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ShortcutCategory {
  name: string;
  shortcuts: Array<{
    keys: string[];
    description: string;
  }>;
}

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({ isOpen, onClose }) => {
  const categories: ShortcutCategory[] = [
    {
      name: 'General',
      shortcuts: [
        { keys: ['⌘', 'K'], description: 'Open command palette' },
        { keys: ['⌘', 'S'], description: 'Save notebook' },
        { keys: ['⌘', '/'], description: 'Show keyboard shortcuts' },
        { keys: ['Esc'], description: 'Close dialogs / Cancel operations' },
      ]
    },
    {
      name: 'Cell Operations',
      shortcuts: [
        { keys: ['Shift', 'Enter'], description: 'Run current cell' },
        { keys: ['⌘', 'Enter'], description: 'Add new prompt cell below' },
        { keys: ['Alt', 'M'], description: 'Add markdown cell' },
        { keys: ['Alt', 'C'], description: 'Add code cell' },
        { keys: ['Delete'], description: 'Delete selected cell (when focused)' },
        { keys: ['⌘', 'D'], description: 'Duplicate current cell' },
      ]
    },
    {
      name: 'Navigation',
      shortcuts: [
        { keys: ['↑'], description: 'Move to previous cell' },
        { keys: ['↓'], description: 'Move to next cell' },
        { keys: ['⌘', '↑'], description: 'Move cell up' },
        { keys: ['⌘', '↓'], description: 'Move cell down' },
        { keys: ['Tab'], description: 'Navigate to next element' },
        { keys: ['Shift', 'Tab'], description: 'Navigate to previous element' },
      ]
    },
    {
      name: 'Editor',
      shortcuts: [
        { keys: ['⌘', 'B'], description: 'Bold text (markdown)' },
        { keys: ['⌘', 'I'], description: 'Italic text (markdown)' },
        { keys: ['⌘', 'K'], description: 'Insert link (markdown)' },
        { keys: ['{{'], description: 'Trigger variable picker (prompt cells)' },
        { keys: ['⌘', 'Z'], description: 'Undo' },
        { keys: ['⌘', 'Shift', 'Z'], description: 'Redo' },
      ]
    },
    {
      name: 'Advanced',
      shortcuts: [
        { keys: ['⌘', 'Shift', 'P'], description: 'Toggle preview (markdown)' },
        { keys: ['⌘', 'Alt', 'R'], description: 'Run all cells' },
        { keys: ['⌘', 'Alt', 'C'], description: 'Clear all outputs' },
        { keys: ['⌘', 'Shift', 'D'], description: 'Toggle dark mode' },
        { keys: ['⌘', 'Alt', 'V'], description: 'Toggle variables sidebar' },
      ]
    }
  ];

  const Key: React.FC<{ children: string }> = ({ children }) => (
    <kbd className="px-2 py-1 text-xs font-mono bg-gray-100 dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded">
      {children}
    </kbd>
  );

  return (
    <Dialog.Root open={isOpen} onOpenChange={onClose}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/50 z-50" />
        <Dialog.Content className="fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-white dark:bg-gray-900 rounded-lg shadow-xl w-full max-w-3xl max-h-[80vh] overflow-hidden z-50">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.2 }}
          >
            {/* Header */}
            <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
              <div className="flex items-center gap-3">
                <Command className="h-5 w-5 text-gray-600 dark:text-gray-400" />
                <Dialog.Title className="text-lg font-semibold text-gray-900 dark:text-gray-100">
                  Keyboard Shortcuts
                </Dialog.Title>
              </div>
              <IconButton onClick={onClose} variant="ghost">
                <X className="h-4 w-4" />
              </IconButton>
            </div>

            {/* Content */}
            <div className="p-6 overflow-y-auto max-h-[calc(80vh-120px)]">
              <div className="space-y-8">
                {categories.map((category) => (
                  <div key={category.name}>
                    <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-3">
                      {category.name}
                    </h3>
                    <div className="space-y-2">
                      {category.shortcuts.map((shortcut, index) => (
                        <motion.div
                          key={index}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: index * 0.02 }}
                          className="flex items-center justify-between py-2 px-3 rounded hover:bg-gray-50 dark:hover:bg-gray-800"
                        >
                          <span className="text-sm text-gray-700 dark:text-gray-300">
                            {shortcut.description}
                          </span>
                          <div className="flex items-center gap-1">
                            {shortcut.keys.map((key, keyIndex) => (
                              <React.Fragment key={keyIndex}>
                                <Key>{key}</Key>
                                {keyIndex < shortcut.keys.length - 1 && (
                                  <span className="text-xs text-gray-500 mx-1">+</span>
                                )}
                              </React.Fragment>
                            ))}
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* Tips */}
              <div className="mt-8 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                <h4 className="text-sm font-medium text-blue-900 dark:text-blue-100 mb-2">
                  Pro Tips
                </h4>
                <ul className="text-sm text-blue-800 dark:text-blue-200 space-y-1">
                  <li>• Use ⌘K to quickly access any feature with the command palette</li>
                  <li>• Hold Shift while clicking cells to select multiple</li>
                  <li>• Drag cells to reorder them in your notebook</li>
                  <li>• Double-click markdown cells to edit them</li>
                </ul>
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800">
              <p className="text-xs text-gray-600 dark:text-gray-400 text-center">
                Press <Key>?</Key> anytime to show this help
              </p>
            </div>
          </motion.div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};