import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { NotebookCell } from '../cells/NotebookCell';
import { AddCellButtons } from './AddCellButtons';
import { useNotebookStore } from '../../stores/notebookStore';
import { PageTransition } from '../animations/PageTransition';

export const AnimatedNotebook: React.FC = () => {
  const { cells } = useNotebookStore();

  const cellVariants = {
    initial: { 
      opacity: 0, 
      y: 20,
      scale: 0.95 
    },
    animate: { 
      opacity: 1, 
      y: 0,
      scale: 1,
      transition: {
        duration: 0.3,
        ease: 'easeOut'
      }
    },
    exit: { 
      opacity: 0, 
      x: -50,
      scale: 0.95,
      transition: {
        duration: 0.2
      }
    }
  };

  return (
    <PageTransition>
      <div className="max-w-4xl mx-auto px-6 py-8">
        {cells.length === 0 ? (
          <motion.div 
            className="text-center py-12"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <motion.h3 
              className="text-lg font-medium text-gray-900 mb-2"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
            >
              Welcome to your new notebook!
            </motion.h3>
            <motion.p 
              className="text-gray-600 mb-6"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4 }}
            >
              Start by adding a cell to begin building your prompt engineering workflow.
            </motion.p>
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.5 }}
            >
              <AddCellButtons />
            </motion.div>
          </motion.div>
        ) : (
          <div className="space-y-0">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.2 }}
            >
              <AddCellButtons position={0} />
            </motion.div>
            
            <AnimatePresence mode="popLayout">
              {cells.map((cell, index) => (
                <motion.div
                  key={cell.id}
                  layout
                  variants={cellVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  drag="y"
                  dragConstraints={{ top: 0, bottom: 0 }}
                  dragElastic={0.2}
                  dragTransition={{ bounceStiffness: 300, bounceDamping: 20 }}
                  whileDrag={{ scale: 1.02, zIndex: 10 }}
                >
                  <NotebookCell cell={cell} cellIndex={index} />
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <AddCellButtons position={index + 1} />
                  </motion.div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>
    </PageTransition>
  );
};