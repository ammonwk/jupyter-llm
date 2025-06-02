import React, { useMemo } from 'react';
import { 
  Tooltip, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import { 
  Activity, 
  Zap,
  CheckCircle,
  XCircle,
  Variable
} from 'lucide-react';
import { useNotebookStore } from '../../stores/notebookStore';

export const NotebookAnalytics: React.FC = () => {
  const { cells, variables, notebookName } = useNotebookStore();

  // Compute analytics data
  const analyticsData = useMemo(() => {
    // Cell type distribution
    const cellTypes = cells.reduce((acc, cell) => {
      acc[cell.type] = (acc[cell.type] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const cellTypeData = Object.entries(cellTypes).map(([type, count]) => ({
      type: type.charAt(0).toUpperCase() + type.slice(1),
      count,
      percentage: Math.round((count / cells.length) * 100)
    }));

    // Cell execution stats based on cell states and outputs
    const executedCells = cells.filter(cell => 
      cell.executionCount !== null && cell.executionCount > 0
    );
    
    const cellsWithErrors = cells.filter(cell => 
      cell.executionState === 'error' || 
      cell.outputs.some(output => output.type === 'error')
    );

    const cellsWithSuccess = cells.filter(cell => 
      cell.executionState === 'completed' &&
      !cell.outputs.some(output => output.type === 'error')
    );

    // Execution history from cells
    const recentExecutions = executedCells
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
      .slice(0, 10)
      .map((cell, index) => ({
        execution: index + 1,
        cellId: cell.id.slice(0, 8),
        type: cell.type,
        hasError: cell.outputs.some(output => output.type === 'error'),
        outputLength: cell.outputs.reduce((sum, output) => 
          sum + (output.content?.length || 0), 0
        )
      }));

    // Success/failure rate
    const successCount = cellsWithSuccess.length;
    const errorCount = cellsWithErrors.length;
    const totalExecuted = executedCells.length;
    const successRate = totalExecuted > 0 
      ? Math.round((successCount / totalExecuted) * 100) 
      : 0;

    // Total metrics
    const totalExecutions = cells.reduce((sum, cell) => 
      sum + (cell.executionCount || 0), 0
    );
    const avgExecutionsPerCell = executedCells.length > 0
      ? totalExecutions / executedCells.length
      : 0;

    // Variable usage analysis
    const variableUsage = variables.map(v => ({
      name: v.name,
      usageCount: cells.filter(cell => 
        cell.content.includes(`{{${v.name}}}`)
      ).length
    })).sort((a, b) => b.usageCount - a.usageCount);

    return {
      cellTypeData,
      recentExecutions,
      successRate,
      totalExecutions,
      avgExecutionsPerCell,
      successCount,
      errorCount,
      totalExecuted,
      variableUsage
    };
  }, [cells, variables]);

  const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

  const StatCard: React.FC<{
    title: string;
    value: string | number;
    icon: React.ComponentType<{ className?: string }>;
    color?: string;
    subtitle?: string;
  }> = ({ title, value, icon: Icon, color = 'blue', subtitle }) => {
    const getColorClasses = (color: string) => {
      switch (color) {
        case 'green':
          return { bg: 'bg-green-100', text: 'text-green-600' };
        case 'yellow':
          return { bg: 'bg-yellow-100', text: 'text-yellow-600' };
        case 'red':
          return { bg: 'bg-red-100', text: 'text-red-600' };
        default:
          return { bg: 'bg-blue-100', text: 'text-blue-600' };
      }
    };
    
    const colorClasses = getColorClasses(color);
    
    return (
      <div className="bg-white rounded-lg border border-gray-200 p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-gray-600">{title}</span>
          <div className={`p-1.5 rounded ${colorClasses.bg}`}>
            <Icon className={`h-4 w-4 ${colorClasses.text}`} />
          </div>
        </div>
        <p className="text-2xl font-bold text-gray-900">{value}</p>
        {subtitle && (
          <p className="text-xs text-gray-500 mt-1">{subtitle}</p>
        )}
      </div>
    );
  };

  if (cells.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="text-center">
          <Activity className="h-12 w-12 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No Analytics Available</h3>
          <p className="text-gray-500">
            Start adding cells and running executions to see analytics.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 p-6 space-y-6 overflow-y-auto">
      {/* Header */}
      <div>
        <h2 className="text-xl font-semibold text-gray-900">
          Analytics for "{notebookName || 'Untitled Notebook'}"
        </h2>
        <p className="text-sm text-gray-500 mt-1">
          Track cell executions and variable usage for this notebook
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Executions"
          value={analyticsData.totalExecutions}
          icon={Activity}
          color="blue"
          subtitle={`${analyticsData.successRate}% success rate`}
        />
        <StatCard
          title="Cells Executed"
          value={analyticsData.totalExecuted}
          icon={CheckCircle}
          color="green"
          subtitle={`Out of ${cells.length} total cells`}
        />
        <StatCard
          title="Avg Runs/Cell"
          value={analyticsData.avgExecutionsPerCell.toFixed(1)}
          icon={Zap}
          color="yellow"
        />
        <StatCard
          title="Active Variables"
          value={variables.length}
          icon={Variable}
          color="red"
          subtitle={analyticsData.variableUsage.filter(v => v.usageCount > 0).length + ' in use'}
        />
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Cell Type Distribution */}
        {analyticsData.cellTypeData.length > 0 && (
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <h3 className="text-sm font-medium text-gray-900 mb-4">Cell Type Distribution</h3>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie
                  data={analyticsData.cellTypeData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ type, percentage }) => `${type} ${percentage}%`}
                  outerRadius={70}
                  fill="#8884d8"
                  dataKey="count"
                >
                  {analyticsData.cellTypeData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Recent Executions */}
        {analyticsData.recentExecutions.length > 0 && (
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <h3 className="text-sm font-medium text-gray-900 mb-4">Recent Executions</h3>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {analyticsData.recentExecutions.map((exec, index) => (
                <div 
                  key={index}
                  className="flex items-center justify-between py-2 px-3 bg-gray-50 rounded"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-mono text-gray-500">
                      {exec.cellId}
                    </span>
                    <span className="text-xs px-2 py-1 bg-blue-100 text-blue-700 rounded">
                      {exec.type}
                    </span>
                  </div>
                  {exec.hasError ? (
                    <XCircle className="h-4 w-4 text-red-500" />
                  ) : (
                    <CheckCircle className="h-4 w-4 text-green-500" />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Success/Error Summary */}
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <h3 className="text-sm font-medium text-gray-900 mb-4">Execution Status</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-500" />
                <span className="text-sm text-gray-600">Successful</span>
              </div>
              <span className="text-sm font-medium text-gray-900">
                {analyticsData.successCount}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <XCircle className="h-4 w-4 text-red-500" />
                <span className="text-sm text-gray-600">Failed</span>
              </div>
              <span className="text-sm font-medium text-gray-900">
                {analyticsData.errorCount}
              </span>
            </div>
            <div className="pt-3 border-t">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-600">Success Rate</span>
                <span className="text-lg font-bold text-gray-900">
                  {analyticsData.successRate}%
                </span>
              </div>
              <div className="mt-2 w-full bg-gray-200 rounded-full h-2">
                <div 
                  className="bg-green-500 h-2 rounded-full"
                  style={{ width: `${analyticsData.successRate}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Variable Usage */}
      {analyticsData.variableUsage.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <h3 className="text-sm font-medium text-gray-900 mb-4">Variable Usage</h3>
          <div className="space-y-2">
            {analyticsData.variableUsage.slice(0, 5).map((variable) => (
              <div key={variable.name} className="flex items-center justify-between py-2">
                <span className="font-mono text-sm text-blue-600">{variable.name}</span>
                <span className="text-sm text-gray-500">
                  Used in {variable.usageCount} cell{variable.usageCount !== 1 ? 's' : ''}
                </span>
              </div>
            ))}
            {analyticsData.variableUsage.length === 0 && (
              <p className="text-sm text-gray-500 text-center py-4">
                No variables are currently being used in cells
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};