import React from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

interface AttackTrendChartProps {
  data: Array<{
    bucket: string;
    totalRequests: number;
    suspiciousRequests: number;
    blockedAttacks: number;
  }>;
}

export const AttackTrendChart: React.FC<AttackTrendChartProps> = ({ data }) => {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id="totalReqGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="suspiciousGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.45} />
              <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="blockedGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
          <XAxis
            dataKey="bucket"
            stroke="#64748b"
            fontSize={11}
            tickLine={false}
            axisLine={false}
          />
          <YAxis stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
          <Tooltip
            contentStyle={{
              backgroundColor: '#080e1a',
              borderColor: '#1e293b',
              borderRadius: '12px',
              color: '#f8fafc',
              fontSize: '12px',
            }}
          />
          <Area
            type="monotone"
            dataKey="totalRequests"
            name="Total Requests"
            stroke="#06b6d4"
            strokeWidth={2}
            fill="url(#totalReqGrad)"
          />
          <Area
            type="monotone"
            dataKey="suspiciousRequests"
            name="Suspicious Requests"
            stroke="#f43f5e"
            strokeWidth={2}
            fill="url(#suspiciousGrad)"
          />
          <Area
            type="monotone"
            dataKey="blockedAttacks"
            name="Blocked Attacks"
            stroke="#8b5cf6"
            strokeWidth={2}
            fill="url(#blockedGrad)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};
