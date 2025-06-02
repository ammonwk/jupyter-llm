import React, { useState, useEffect } from 'react';
import { Wifi, WifiOff, AlertCircle } from 'lucide-react';
import { ApiService } from '../../services/api';
import { ErrorHandler } from '../../utils/errorHandling';

export const HealthStatus: React.FC = () => {
  const [status, setStatus] = useState<{
    backend: 'connected' | 'disconnected' | 'error';
    openrouter: 'connected' | 'disconnected' | 'error';
    lastCheck: Date | null;
  }>({
    backend: 'disconnected',
    openrouter: 'disconnected',
    lastCheck: null,
  });

  const checkHealth = async () => {
    try {
      const health = await ApiService.checkHealth();
      
      // Map backend response to our status format
      const backendStatus = 'connected'; // If we got a response, backend is connected
      const openrouterStatus = health.openrouter === 'connected' || health.openrouter === 'healthy' ? 'connected' : 'disconnected';
      
      setStatus({
        backend: backendStatus,
        openrouter: openrouterStatus,
        lastCheck: new Date(),
      });
    } catch (error) {
      ErrorHandler.handleSilent(error, 'health-check');
      setStatus({
        backend: 'disconnected',
        openrouter: 'disconnected',
        lastCheck: new Date(),
      });
    }
  };

  useEffect(() => {
    checkHealth();
    const interval = setInterval(checkHealth, 30000); // Check every 30 seconds
    return () => clearInterval(interval);
  }, []);

  const getStatusIcon = (connectionStatus: string) => {
    switch (connectionStatus) {
      case 'connected':
        return <Wifi className="h-4 w-4 text-green-600" />;
      case 'disconnected':
        return <WifiOff className="h-4 w-4 text-red-600" />;
      default:
        return <AlertCircle className="h-4 w-4 text-yellow-600" />;
    }
  };

  const getStatusColor = (connectionStatus: string) => {
    switch (connectionStatus) {
      case 'connected':
        return 'text-green-600';
      case 'disconnected':
        return 'text-red-600';
      default:
        return 'text-yellow-600';
    }
  };

  return (
    <div className="flex items-center gap-4 text-sm">
      <div className="flex items-center gap-1">
        {getStatusIcon(status.backend)}
        <span className={getStatusColor(status.backend)}>
          Backend
        </span>
      </div>
      
      <div className="flex items-center gap-1">
        {getStatusIcon(status.openrouter)}
        <span className={getStatusColor(status.openrouter)}>
          OpenRouter
        </span>
      </div>
      
      {status.lastCheck && (
        <span className="text-gray-500 text-xs">
          Last check: {status.lastCheck.toLocaleTimeString()}
        </span>
      )}
    </div>
  );
};