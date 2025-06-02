import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface User {
  id: string;
  name: string;
  avatar?: string;
  color: string;
  cursor?: { x: number; y: number };
  activeCell?: string;
}

interface PresenceIndicatorProps {
  users: User[];
  currentUserId: string;
  showCursors?: boolean;
}

export const PresenceIndicator: React.FC<PresenceIndicatorProps> = ({ 
  users, 
  currentUserId,
  showCursors = true
}) => {
  const otherUsers = users.filter(u => u.id !== currentUserId);

  return (
    <>
      {/* User avatars in header */}
      <div className="flex items-center -space-x-2">
        <AnimatePresence>
          {otherUsers.slice(0, 5).map((user) => (
            <motion.div
              key={user.id}
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              whileHover={{ scale: 1.1, zIndex: 10 }}
              className="relative"
            >
              <div
                className="w-8 h-8 rounded-full border-2 border-white dark:border-gray-800 flex items-center justify-center text-xs font-medium text-white cursor-pointer"
                style={{ backgroundColor: user.color }}
                title={user.name}
              >
                {user.avatar ? (
                  <img src={user.avatar} alt={user.name} className="w-full h-full rounded-full" />
                ) : (
                  user.name.charAt(0).toUpperCase()
                )}
              </div>
              {/* Online indicator */}
              <div className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-500 rounded-full border-2 border-white dark:border-gray-800" />
            </motion.div>
          ))}
        </AnimatePresence>
        
        {otherUsers.length > 5 && (
          <motion.div
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-8 h-8 rounded-full bg-gray-300 dark:bg-gray-600 border-2 border-white dark:border-gray-800 flex items-center justify-center text-xs font-medium text-gray-700 dark:text-gray-300"
          >
            +{otherUsers.length - 5}
          </motion.div>
        )}
      </div>

      {/* Cursor tracking */}
      {showCursors && (
        <AnimatePresence>
          {otherUsers.map((user) => (
            user.cursor && (
              <motion.div
                key={`cursor-${user.id}`}
                className="fixed pointer-events-none z-50"
                initial={{ opacity: 0 }}
                animate={{ 
                  opacity: 1,
                  x: user.cursor.x,
                  y: user.cursor.y
                }}
                exit={{ opacity: 0 }}
                transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              >
                <svg width="20" height="20" viewBox="0 0 20 20">
                  <path
                    d="M0 0 L8 12 L3 12 L0 18 Z"
                    fill={user.color}
                    stroke="white"
                    strokeWidth="1"
                  />
                </svg>
                <div 
                  className="mt-1 px-2 py-1 rounded text-xs text-white whitespace-nowrap"
                  style={{ backgroundColor: user.color }}
                >
                  {user.name}
                </div>
              </motion.div>
            )
          ))}
        </AnimatePresence>
      )}
    </>
  );
};

interface CellPresenceProps {
  cellId: string;
  users: User[];
}

export const CellPresence: React.FC<CellPresenceProps> = ({ cellId, users }) => {
  const activeUsers = users.filter(u => u.activeCell === cellId);

  if (activeUsers.length === 0) return null;

  return (
    <div className="absolute -left-8 top-0 flex flex-col gap-1">
      {activeUsers.map((user) => (
        <motion.div
          key={user.id}
          initial={{ scale: 0, x: -10 }}
          animate={{ scale: 1, x: 0 }}
          className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium text-white"
          style={{ backgroundColor: user.color }}
          title={`${user.name} is editing`}
        >
          {user.name.charAt(0).toUpperCase()}
        </motion.div>
      ))}
    </div>
  );
};

interface TypingIndicatorProps {
  users: User[];
  cellId: string;
}

export const TypingIndicator: React.FC<TypingIndicatorProps> = ({ users, cellId }) => {
  const typingUsers = users.filter(u => u.activeCell === cellId);
  const [dots, setDots] = useState(0);

  useEffect(() => {
    if (typingUsers.length === 0) return;

    const interval = setInterval(() => {
      setDots((prev) => (prev + 1) % 4);
    }, 500);

    return () => clearInterval(interval);
  }, [typingUsers.length]);

  if (typingUsers.length === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="absolute bottom-2 left-4 text-xs text-gray-500 dark:text-gray-400"
    >
      {typingUsers.map(u => u.name).join(', ')} {typingUsers.length === 1 ? 'is' : 'are'} typing
      {'.'.repeat(dots)}
    </motion.div>
  );
};