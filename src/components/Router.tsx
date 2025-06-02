import React, { useState, useEffect } from 'react';
import { SharedNotebook } from './notebook/SharedNotebook';

interface RouterProps {
  children: React.ReactNode;
}

export const Router: React.FC<RouterProps> = ({ children }) => {
  const [currentPath, setCurrentPath] = useState(window.location.pathname);

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Check if this is a shared notebook URL
  const sharedMatch = currentPath.match(/^\/shared\/([a-f0-9-]+)$/);
  
  if (sharedMatch) {
    const notebookId = sharedMatch[1];
    return <SharedNotebook notebookId={notebookId} />;
  }

  // Default to the main app
  return <>{children}</>;
};