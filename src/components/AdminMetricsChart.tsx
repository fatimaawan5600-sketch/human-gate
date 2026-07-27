/**
 * AdminMetricsChart Component
 * 
 * Simple bar chart showing mints vs claims over time using pure CSS.
 * No external chart library dependencies.
 */

import React from 'react';

interface TimeseriesDataPoint {
  date: string; // YYYY-MM-DD format
  mints: number;
  claims: number;
}

interface AdminMetricsChartProps {
  data: TimeseriesDataPoint[];
  loading?: boolean;
}

export function AdminMetricsChart({ data, loading = false }: AdminMetricsChartProps) {
  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="animate-pulse">
          <div className="h-6 bg-gray-200 rounded w-1/3 mb-6"></div>
          <div className="space-y-3">
            {[...Array(7)].map((_, i) => (
              <div key={i} className="flex items-center gap-4">
                <div className="h-4 bg-gray-200 rounded w-16"></div>
                <div className="flex-1 h-12 bg-gray-200 rounded"></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12">
        <div className="text-center">
          <div className="text-4xl mb-4">📊</div>
          <p className="text-gray-500">No timeseries data available</p>
        </div>
      </div>
    );
  }

  // Calculate max value for scaling
  const maxValue = Math.max(
    ...data.map((d) => Math.max(d.mints, d.claims)),
    1 // Prevent division by zero
  );

  // Format date for display
  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  // Get last 14 days or all data if less
  const displayData = data.slice(-14);

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 border-b border-gray-200">
        <h2 className="text-lg font-semibold text-gray-900">Activity Over Time</h2>
        <p className="text-sm text-gray-500 mt-1">
          Daily mints and claims (last {displayData.length} days)
        </p>
      </div>

      {/* Legend */}
      <div className="px-6 pt-4 pb-2 flex items-center gap-6">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-blue-500"></div>
          <span className="text-sm text-gray-600">SBT Mints</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-green-500"></div>
          <span className="text-sm text-gray-600">ATT Claims</span>
        </div>
      </div>

      {/* Chart */}
      <div className="px-6 py-4">
        <div className="space-y-4">
          {displayData.map((dataPoint, index) => {
            const mintHeight = (dataPoint.mints / maxValue) * 100;
            const claimHeight = (dataPoint.claims / maxValue) * 100;
            const hasActivity = dataPoint.mints > 0 || dataPoint.claims > 0;

            return (
              <div key={`${dataPoint.date}-${index}`} className="flex items-center gap-4">
                {/* Date Label */}
                <div className="w-20 text-xs text-gray-600 text-right">
                  {formatDate(dataPoint.date)}
                </div>

                {/* Bars Container */}
                <div className="flex-1 flex items-end gap-2 h-16">
                  {/* Mints Bar */}
                  <div className="flex-1 relative group">
                    <div
                      className="bg-blue-500 rounded-t transition-all duration-300 hover:bg-blue-600"
                      style={{
                        height: hasActivity ? `${Math.max(mintHeight, 4)}%` : '4px',
                        minHeight: hasActivity ? '8px' : '4px',
                      }}
                    >
                      {/* Tooltip */}
                      {dataPoint.mints > 0 && (
                        <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-2 py-1 bg-gray-900 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
                          {dataPoint.mints} mint{dataPoint.mints !== 1 ? 's' : ''}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Claims Bar */}
                  <div className="flex-1 relative group">
                    <div
                      className="bg-green-500 rounded-t transition-all duration-300 hover:bg-green-600"
                      style={{
                        height: hasActivity ? `${Math.max(claimHeight, 4)}%` : '4px',
                        minHeight: hasActivity ? '8px' : '4px',
                      }}
                    >
                      {/* Tooltip */}
                      {dataPoint.claims > 0 && (
                        <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-2 py-1 bg-gray-900 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
                          {dataPoint.claims} claim{dataPoint.claims !== 1 ? 's' : ''}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Value Labels */}
                <div className="w-24 flex gap-2 text-xs text-gray-500">
                  <span className="w-10 text-right">{dataPoint.mints}</span>
                  <span className="w-10 text-right">{dataPoint.claims}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Summary Stats */}
        <div className="mt-6 pt-4 border-t border-gray-200 grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs text-gray-500 mb-1">Total Mints</p>
            <p className="text-2xl font-bold text-blue-600">
              {data.reduce((sum, d) => sum + d.mints, 0)}
            </p>
          </div>
          <div>
            <p className="text-xs text-gray-500 mb-1">Total Claims</p>
            <p className="text-2xl font-bold text-green-600">
              {data.reduce((sum, d) => sum + d.claims, 0)}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
