import React, { createContext, useContext, useState, ReactNode } from 'react';

export interface ReportLog {
  timestamp: string;
  message: string;
  type: 'info' | 'warning' | 'error' | 'success';
}

export interface Report {
  id: string;
  timestamp: string;
  scenarioId: string;
  title: string;
  description: string;
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  type: string;
  status: 'Blocked' | 'Detected' | 'Mitigated';
  logs: ReportLog[];
  metrics: {
    cpuPeak: number;
    packetCount: number;
    latency: number;
  };
}

interface ReportContextType {
  reports: Report[];
  addReport: (report: Report) => void;
  clearReports: () => void;
}

const ReportContext = createContext<ReportContextType | undefined>(undefined);

export function ReportProvider({ children }: { children: ReactNode }) {
  const [reports, setReports] = useState<Report[]>([]);

  const addReport = (report: Report) => {
    setReports(prev => [report, ...prev]);
  };

  const clearReports = () => {
    setReports([]);
  };

  return (
    <ReportContext.Provider value={{ reports, addReport, clearReports }}>
      {children}
    </ReportContext.Provider>
  );
}

export function useReports() {
  const context = useContext(ReportContext);
  if (context === undefined) {
    throw new Error('useReports must be used within a ReportProvider');
  }
  return context;
}
