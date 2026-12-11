import React, { useState } from 'react';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

interface AppShellProps {
  title: string;
  children: React.ReactNode;
  onSimulateTraffic?: () => void;
  simulating?: boolean;
  streamConnected?: boolean;
}

export const AppShell: React.FC<AppShellProps> = ({
  title,
  children,
  onSimulateTraffic,
  simulating,
  streamConnected,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-obsidian-950 text-slate-100">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          title={title}
          onMenuClick={() => setSidebarOpen(true)}
          onSimulateTraffic={onSimulateTraffic}
          simulating={simulating}
          streamConnected={streamConnected}
        />
        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
};
