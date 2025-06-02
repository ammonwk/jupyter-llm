import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageCircle, Send, X, MoreVertical, Edit2, Trash2, Play, Share } from 'lucide-react';
import { IconButton } from '../ui/IconButton';
import { Button } from '../ui/Button';
import { cn } from '../../utils/cn';
import { formatTimestamp } from '../../utils/formatTime';

interface Comment {
  id: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  content: string;
  timestamp: number;
  edited?: boolean;
  resolved?: boolean;
}

interface CommentThreadProps {
  cellId: string;
  comments: Comment[];
  currentUserId: string;
  onAddComment: (content: string) => void;
  onEditComment: (commentId: string, content: string) => void;
  onDeleteComment: (commentId: string) => void;
  onResolve: () => void;
}

export const CommentThread: React.FC<CommentThreadProps> = ({
  comments,
  currentUserId,
  onAddComment,
  onEditComment,
  onDeleteComment,
  onResolve
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [newComment, setNewComment] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [showActions, setShowActions] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newComment.trim()) {
      onAddComment(newComment.trim());
      setNewComment('');
    }
  };

  const handleEdit = (comment: Comment) => {
    setEditingId(comment.id);
    setEditContent(comment.content);
    setShowActions(null);
  };

  const handleSaveEdit = () => {
    if (editingId && editContent.trim()) {
      onEditComment(editingId, editContent.trim());
      setEditingId(null);
      setEditContent('');
    }
  };

  const unresolvedCount = comments.filter(c => !c.resolved).length;

  return (
    <>
      {/* Comment indicator */}
      <motion.button
        className={cn(
          "absolute -right-10 top-2 p-1.5 rounded-full transition-colors",
          unresolvedCount > 0 
            ? "bg-blue-100 text-blue-600 hover:bg-blue-200" 
            : "bg-gray-100 text-gray-600 hover:bg-gray-200"
        )}
        onClick={() => setIsOpen(true)}
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.95 }}
      >
        <MessageCircle className="h-4 w-4" />
        {unresolvedCount > 0 && (
          <span className="absolute -top-1 -right-1 w-4 h-4 bg-blue-600 text-white text-xs rounded-full flex items-center justify-center">
            {unresolvedCount}
          </span>
        )}
      </motion.button>

      {/* Comment thread panel */}
      <AnimatePresence>
        {isOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/20 z-40"
              onClick={() => setIsOpen(false)}
            />

            {/* Panel */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="fixed right-0 top-0 bottom-0 w-96 bg-white dark:bg-gray-900 shadow-xl z-50 flex flex-col"
            >
              {/* Header */}
              <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
                <h3 className="font-medium text-gray-900 dark:text-gray-100">
                  Comments ({comments.length})
                </h3>
                <div className="flex items-center gap-2">
                  {unresolvedCount > 0 && (
                    <Button size="sm" variant="ghost" onClick={onResolve}>
                      Resolve all
                    </Button>
                  )}
                  <IconButton onClick={() => setIsOpen(false)} variant="ghost">
                    <X className="h-4 w-4" />
                  </IconButton>
                </div>
              </div>

              {/* Comments list */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {comments.length === 0 ? (
                  <p className="text-center text-gray-500 dark:text-gray-400 py-8">
                    No comments yet. Start a discussion!
                  </p>
                ) : (
                  comments.map((comment) => (
                    <motion.div
                      key={comment.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={cn(
                        "group relative",
                        comment.resolved && "opacity-60"
                      )}
                    >
                      <div className="flex gap-3">
                        {/* Avatar */}
                        <div className="flex-shrink-0">
                          <div className="w-8 h-8 rounded-full bg-gray-300 dark:bg-gray-600 flex items-center justify-center text-xs font-medium text-gray-700 dark:text-gray-300">
                            {comment.userAvatar ? (
                              <img src={comment.userAvatar} alt={comment.userName} className="w-full h-full rounded-full" />
                            ) : (
                              comment.userName.charAt(0).toUpperCase()
                            )}
                          </div>
                        </div>

                        {/* Content */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-sm font-medium text-gray-900 dark:text-gray-100">
                              {comment.userName}
                            </span>
                            <span className="text-xs text-gray-500 dark:text-gray-400">
                              {formatTimestamp(comment.timestamp)}
                            </span>
                            {comment.edited && (
                              <span className="text-xs text-gray-400 dark:text-gray-500">
                                (edited)
                              </span>
                            )}
                          </div>

                          {editingId === comment.id ? (
                            <div className="space-y-2">
                              <textarea
                                value={editContent}
                                onChange={(e) => setEditContent(e.target.value)}
                                className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800"
                                rows={3}
                                autoFocus
                              />
                              <div className="flex gap-2">
                                <Button size="sm" onClick={handleSaveEdit}>
                                  Save
                                </Button>
                                <Button 
                                  size="sm" 
                                  variant="ghost"
                                  onClick={() => {
                                    setEditingId(null);
                                    setEditContent('');
                                  }}
                                >
                                  Cancel
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
                              {comment.content}
                            </p>
                          )}
                        </div>

                        {/* Actions */}
                        {comment.userId === currentUserId && !editingId && (
                          <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                            <IconButton
                              size="sm"
                              variant="ghost"
                              onClick={() => setShowActions(showActions === comment.id ? null : comment.id)}
                            >
                              <MoreVertical className="h-4 w-4" />
                            </IconButton>

                            {showActions === comment.id && (
                              <motion.div
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                className="absolute right-0 mt-1 w-32 bg-white dark:bg-gray-800 rounded-md shadow-lg border border-gray-200 dark:border-gray-700 py-1 z-10"
                              >
                                <button
                                  onClick={() => handleEdit(comment)}
                                  className="w-full px-3 py-1.5 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-2"
                                >
                                  <Edit2 className="h-3 w-3" />
                                  Edit
                                </button>
                                <button
                                  onClick={() => {
                                    onDeleteComment(comment.id);
                                    setShowActions(null);
                                  }}
                                  className="w-full px-3 py-1.5 text-left text-sm text-red-600 hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-2"
                                >
                                  <Trash2 className="h-3 w-3" />
                                  Delete
                                </button>
                              </motion.div>
                            )}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  ))
                )}
              </div>

              {/* New comment form */}
              <form onSubmit={handleSubmit} className="p-4 border-t border-gray-200 dark:border-gray-700">
                <div className="flex gap-2">
                  <textarea
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder="Add a comment..."
                    className="flex-1 px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 resize-none"
                    rows={2}
                  />
                  <Button
                    type="submit"
                    size="sm"
                    disabled={!newComment.trim()}
                    className="self-end"
                  >
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
};

// Activity feed component
interface Activity {
  id: string;
  type: 'comment' | 'edit' | 'execution' | 'share';
  userId: string;
  userName: string;
  timestamp: number;
  details: string;
  cellId?: string;
}

interface ActivityFeedProps {
  activities: Activity[];
}

export const ActivityFeed: React.FC<ActivityFeedProps> = ({ activities }) => {
  const getActivityIcon = (type: Activity['type']) => {
    switch (type) {
      case 'comment': return MessageCircle;
      case 'edit': return Edit2;
      case 'execution': return Play;
      case 'share': return Share;
    }
  };

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-medium text-gray-900 dark:text-gray-100 mb-3">
        Recent Activity
      </h3>
      <div className="space-y-2">
        {activities.map((activity) => {
          const Icon = getActivityIcon(activity.type);
          return (
            <motion.div
              key={activity.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="flex items-start gap-3 p-2 rounded hover:bg-gray-50 dark:hover:bg-gray-800"
            >
              <div className={cn(
                "p-1.5 rounded",
                activity.type === 'comment' && "bg-blue-100 text-blue-600",
                activity.type === 'edit' && "bg-yellow-100 text-yellow-600",
                activity.type === 'execution' && "bg-green-100 text-green-600",
                activity.type === 'share' && "bg-purple-100 text-purple-600"
              )}>
                <Icon className="h-3 w-3" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-gray-900 dark:text-gray-100">
                  <span className="font-medium">{activity.userName}</span>{' '}
                  {activity.details}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {formatTimestamp(activity.timestamp)}
                </p>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};