import toast from 'react-hot-toast';

export interface ErrorHandlingOptions {
  /** Whether to show a toast notification to the user */
  showToast?: boolean;
  /** Whether to log to console for debugging */
  logToConsole?: boolean;
  /** Custom toast message. If not provided, a default message will be used */
  toastMessage?: string;
  /** Custom log context for debugging */
  logContext?: string;
}

/**
 * Standardized error handling utility for the application
 * Ensures consistent error reporting and user feedback
 */
export class ErrorHandler {
  /**
   * Handle an error with consistent logging and user feedback
   */
  static handle(
    error: Error | unknown,
    context: string,
    options: ErrorHandlingOptions = {}
  ): void {
    const {
      showToast = true,
      logToConsole = true,
      toastMessage,
      logContext
    } = options;

    // Log to console for debugging
    if (logToConsole) {
      const logPrefix = logContext || context;
      console.error(`[${logPrefix}]`, error);
    }

    // Show user-friendly toast notification
    if (showToast) {
      const userMessage = toastMessage || this.getDefaultErrorMessage(context);
      toast.error(userMessage);
    }
  }

  /**
   * Handle API errors specifically
   */
  static handleApiError(
    error: Error | unknown,
    operation: string,
    customMessage?: string
  ): void {
    const isNetworkError = error instanceof Error && 
      (error.message.includes('fetch') || error.message.includes('network'));
    
    const defaultMessage = isNetworkError 
      ? `Network error during ${operation}. Please check your connection.`
      : `Failed to ${operation}. Please try again.`;

    this.handle(error, `API:${operation}`, {
      toastMessage: customMessage || defaultMessage
    });
  }

  /**
   * Handle errors that shouldn't show user notifications (internal errors)
   */
  static handleSilent(error: Error | unknown, context: string): void {
    this.handle(error, context, { 
      showToast: false,
      logToConsole: true 
    });
  }

  /**
   * Handle validation errors
   */
  static handleValidation(message: string, context?: string): void {
    if (context) {
      console.warn(`[Validation:${context}]`, message);
    }
    toast.error(message);
  }

  /**
   * Generate default error messages based on context
   */
  private static getDefaultErrorMessage(context: string): string {
    const contextMap: Record<string, string> = {
      'notebook:save': 'Failed to save notebook',
      'notebook:load': 'Failed to load notebook', 
      'notebook:create': 'Failed to create notebook',
      'notebook:delete': 'Failed to delete notebook',
      'cell:execute': 'Failed to execute cell',
      'auth:login': 'Login failed',
      'auth:signup': 'Signup failed',
      'auth:logout': 'Logout failed',
      'template:load': 'Failed to load template',
      'template:use': 'Failed to apply template',
      'share:create': 'Failed to create share link',
      'analytics:load': 'Failed to load analytics data',
      'search': 'Search failed'
    };

    return contextMap[context] || 'An unexpected error occurred';
  }
}

/**
 * Wrapper for async operations with standardized error handling
 */
export async function withErrorHandling<T>(
  operation: () => Promise<T>,
  context: string,
  options: ErrorHandlingOptions = {}
): Promise<T | null> {
  try {
    return await operation();
  } catch (error) {
    ErrorHandler.handle(error, context, options);
    return null;
  }
}

/**
 * Network-aware error handling for auto-save scenarios
 */
export function handleAutoSaveError(error: Error | unknown): void {
  const isNetworkError = error instanceof Error && 
    (error.message.includes('fetch') || 
     error.message.includes('network') ||
     error.message.includes('Failed to fetch'));

  if (isNetworkError) {
    // Don't show intrusive toast for network errors during auto-save
    console.warn('[Auto-save] Network error - will retry later:', error);
    // Could show a subtle indicator in the UI instead
  } else {
    ErrorHandler.handle(error, 'auto-save', {
      toastMessage: 'Auto-save failed. Your changes are still preserved locally.'
    });
  }
}