import React from 'react';
import { SeverityLevel } from '../../types';

const SEVERITY_STYLES: Record<SeverityLevel, string> = {
  CRITICAL: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
  HIGH: 'bg-orange-500/15 text-orange-300 border-orange-500/40',
  MEDIUM: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  LOW: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
};

export const SeverityBadge: React.FC<{ severity: SeverityLevel }> = ({ severity }) => {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${SEVERITY_STYLES[severity]}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          severity === 'CRITICAL'
            ? 'bg-rose-400 animate-pulse'
            : severity === 'HIGH'
              ? 'bg-orange-400'
              : severity === 'MEDIUM'
                ? 'bg-amber-400'
                : 'bg-sky-400'
        }`}
      />
      {severity}
    </span>
  );
};
