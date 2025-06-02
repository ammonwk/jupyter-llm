import React, { ReactNode } from 'react';
import { cn } from '../../utils/cn';
import { Breadcrumbs, BreadcrumbItem } from '../ui/Breadcrumbs';

interface PageLayoutProps {
  children: ReactNode;
  className?: string;
  variant?: 'default' | 'full-width' | 'with-sidebar';
  header?: {
    title?: ReactNode;
    subtitle?: string;
    actions?: ReactNode;
    leftContent?: ReactNode;
    className?: string;
  };
  breadcrumbs?: BreadcrumbItem[];
  sidebar?: {
    content: ReactNode;
    side?: 'left' | 'right';
    className?: string;
  };
  contentClassName?: string;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '7xl' | 'full';
  padding?: 'none' | 'sm' | 'md' | 'lg';
  backgroundColor?: 'white' | 'gray' | 'transparent';
}

const maxWidthClasses = {
  sm: 'max-w-2xl',
  md: 'max-w-3xl',
  lg: 'max-w-4xl',
  xl: 'max-w-5xl',
  '2xl': 'max-w-6xl',
  '7xl': 'max-w-7xl',
  full: 'max-w-full'
};

const paddingClasses = {
  none: '',
  sm: 'p-4',
  md: 'p-6',
  lg: 'p-8'
};

const backgroundClasses = {
  white: 'bg-white',
  gray: 'bg-gray-50',
  transparent: ''
};

export const PageLayout: React.FC<PageLayoutProps> = ({
  children,
  className,
  variant = 'default',
  header,
  breadcrumbs,
  sidebar,
  contentClassName,
  maxWidth = '7xl',
  padding = 'md',
  backgroundColor = 'gray'
}) => {
  const hasHeader = header && (header.title || header.leftContent || header.actions);
  
  return (
    <div className={cn(
      'min-h-screen',
      backgroundClasses[backgroundColor],
      className
    )}>
      {/* Header */}
      {hasHeader && (
        <div className={cn(
          'bg-white border-b border-gray-200',
          header.className
        )}>
          <div className={cn(
            variant === 'full-width' ? '' : `${maxWidthClasses[maxWidth]} mx-auto`,
            'px-4 sm:px-6 lg:px-8 py-4'
          )}>
            <div className="flex items-center justify-between">
              {/* Left side - can be custom content or title/subtitle */}
              <div className="flex items-center gap-4 min-w-0 flex-1">
                {header.leftContent || (
                  <div>
                    {typeof header.title === 'string' ? (
                      <h1 className="text-xl sm:text-2xl font-bold text-gray-900">
                        {header.title}
                      </h1>
                    ) : (
                      header.title
                    )}
                    {header.subtitle && (
                      <p className="mt-1 text-sm text-gray-600">
                        {header.subtitle}
                      </p>
                    )}
                  </div>
                )}
              </div>
              
              {/* Right side - actions */}
              {header.actions && (
                <div className="flex items-center gap-2 flex-shrink-0">
                  {header.actions}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Breadcrumbs */}
      {breadcrumbs && breadcrumbs.length > 0 && (
        <div className={cn(
          'bg-white border-b border-gray-100',
          variant === 'full-width' ? '' : `${maxWidthClasses[maxWidth]} mx-auto`
        )}>
          <div className="px-4 sm:px-6 lg:px-8 py-2">
            <Breadcrumbs items={breadcrumbs} />
          </div>
        </div>
      )}

      {/* Main content area */}
      <div className={cn(
        variant === 'with-sidebar' ? 'flex' : '',
        variant === 'full-width' ? '' : `${maxWidthClasses[maxWidth]} mx-auto`,
        backgroundColor === 'white' ? '' : paddingClasses[padding]
      )}>
        {/* Left sidebar */}
        {sidebar && sidebar.side === 'left' && (
          <div className={cn(
            'flex-shrink-0',
            sidebar.className
          )}>
            {sidebar.content}
          </div>
        )}

        {/* Main content */}
        <div className={cn(
          'flex-1',
          variant === 'with-sidebar' && 'min-w-0',
          contentClassName
        )}>
          {children}
        </div>

        {/* Right sidebar */}
        {sidebar && sidebar.side === 'right' && (
          <div className={cn(
            'flex-shrink-0',
            sidebar.className
          )}>
            {sidebar.content}
          </div>
        )}
      </div>
    </div>
  );
};

// Subcomponents for better composition
export const PageHeader: React.FC<{
  children: ReactNode;
  className?: string;
}> = ({ children, className }) => (
  <div className={cn('flex items-center justify-between', className)}>
    {children}
  </div>
);

export const PageContent: React.FC<{
  children: ReactNode;
  className?: string;
  card?: boolean;
}> = ({ children, className, card = false }) => (
  <div className={cn(
    card && 'bg-white rounded-lg shadow-sm',
    className
  )}>
    {children}
  </div>
);