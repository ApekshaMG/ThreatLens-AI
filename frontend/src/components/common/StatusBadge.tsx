import React from 'react';
import { AlertStatus } from '../../types';

const STATUS_STYLES: Record<AlertStatus, string> = {
  OPEN: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
  INVESTIGATING: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  RESOLVED: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  FALSE_POSITIVE: 'bg-slate-500/15 text-slate-300 border-slate-500/35',
};

export const StatusBadge: React.FC<{ status: AlertStatus }> = ({ status }) => {
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${STATUS_STYLES[status]}`}
    >
      {status.replace('_', ' ')}
    </span>
  );
};
