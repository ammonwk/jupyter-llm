import React from 'react';
import { cn } from '../../utils/cn';

interface SkeletonProps {
  className?: string;
  variant?: 'rectangular' | 'circular' | 'text' | 'rounded';
  width?: string | number;
  height?: string | number;
  lines?: number; // For text variant
}

export const Skeleton: React.FC<SkeletonProps> = ({
  className,
  variant = 'rectangular',
  width,
  height,
  lines = 1
}) => {
  const baseClasses = 'animate-pulse bg-gray-200';
  
  const variantClasses = {
    rectangular: 'rounded-none',
    circular: 'rounded-full',
    text: 'rounded-sm',
    rounded: 'rounded-md'
  };

  const style = {
    width: typeof width === 'number' ? `${width}px` : width,
    height: typeof height === 'number' ? `${height}px` : height,
  };

  if (variant === 'text' && lines > 1) {
    return (
      <div className={cn('space-y-2', className)}>
        {Array.from({ length: lines }).map((_, index) => (
          <div
            key={index}
            className={cn(
              baseClasses,
              variantClasses.text,
              index === lines - 1 ? 'w-3/4' : 'w-full'
            )}
            style={{
              height: height || '1rem',
              width: index === lines - 1 ? '75%' : width || '100%'
            }}
          />
        ))}
      </div>
    );
  }

  return (
    <div
      className={cn(
        baseClasses,
        variantClasses[variant],
        className
      )}
      style={style}
    />
  );
};

// Common skeleton patterns
export const NotebookSkeleton: React.FC = () => (
  <div className="space-y-4 p-4">
    {Array.from({ length: 3 }).map((_, index) => (
      <div key={index} className="border border-gray-200 rounded-lg p-4">
        <div className="flex items-center gap-3 mb-3">
          <Skeleton variant="circular" width={24} height={24} />
          <Skeleton variant="text" width="60%" height="1.25rem" />
        </div>
        <Skeleton variant="text" lines={2} className="mb-3" />
        <div className="flex items-center gap-4">
          <Skeleton variant="text" width="80px" height="0.875rem" />
          <Skeleton variant="text" width="100px" height="0.875rem" />
        </div>
      </div>
    ))}
  </div>
);

export const CellSkeleton: React.FC = () => (
  <div className="border-l-4 border-gray-300 bg-white rounded-r-lg mb-2">
    <div className="flex items-center gap-2 px-4 py-2 border-b border-gray-100">
      <Skeleton variant="text" width="40px" height="1rem" />
      <div className="ml-auto flex gap-2">
        <Skeleton variant="circular" width={24} height={24} />
        <Skeleton variant="circular" width={24} height={24} />
        <Skeleton variant="circular" width={24} height={24} />
      </div>
    </div>
    <div className="p-4">
      <Skeleton variant="text" lines={3} />
    </div>
  </div>
);

export const TemplateSkeleton: React.FC = () => (
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-4">
    {Array.from({ length: 6 }).map((_, index) => (
      <div key={index} className="border border-gray-200 rounded-lg p-4">
        <div className="flex items-center justify-between mb-3">
          <Skeleton variant="text" width="70%" height="1.25rem" />
          <Skeleton variant="rounded" width="60px" height="20px" />
        </div>
        <Skeleton variant="text" lines={2} className="mb-3" />
        <div className="flex items-center gap-2 mb-3">
          <Skeleton variant="rounded" width="50px" height="16px" />
          <Skeleton variant="rounded" width="40px" height="16px" />
          <Skeleton variant="rounded" width="60px" height="16px" />
        </div>
        <div className="flex items-center justify-between text-sm">
          <Skeleton variant="text" width="80px" height="0.875rem" />
          <Skeleton variant="text" width="60px" height="0.875rem" />
        </div>
      </div>
    ))}
  </div>
);