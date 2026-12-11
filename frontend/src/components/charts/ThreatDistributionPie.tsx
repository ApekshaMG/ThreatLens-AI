import React from 'react';
import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { ThreatType } from '../../types';

interface ThreatDistributionPieProps {
  data: Array<{
    threatType: ThreatType;
    label: string;
    count: number;
    percentage: number;
  }>;
}

const COLORS = ['#f43f5e', '#06b6d4', '#8b5cf6', '#f59e0b', '#10b981', '#3b82f6', '#ec4899'];

export const ThreatDistributionPie: React.FC<ThreatDistributionPieProps> = ({ data }) => {
  if (!data || data.length === 0) {
    return (
      <div className="flex h-72 items-center justify-center text-xs text-slate-400">
        No threat detections recorded yet.
      </div>
    );
  }

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="count"
            nameKey="label"
            cx="50%"
            cy="46%"
            innerRadius={56}
            outerRadius={86}
            paddingAngle={3}
          >
            {data.map((entry, idx) => (
              <Cell
                key={entry.threatType}
                fill={COLORS[idx % COLORS.length]}
                stroke="rgba(4,7,13,0.9)"
                strokeWidth={2}
              />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              backgroundColor: '#080e1a',
              borderColor: '#1e293b',
              borderRadius: '12px',
              color: '#f8fafc',
              fontSize: '12px',
            }}
            formatter={(value: number, name: string) => [`${value} detections`, name]}
          />
          <Legend
            verticalAlign="bottom"
            height={48}
            wrapperStyle={{ fontSize: '11px', color: '#cbd5e1' }}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
};
