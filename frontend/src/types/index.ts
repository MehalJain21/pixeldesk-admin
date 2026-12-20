export type Role = "ADMIN" | "MANAGER" | "VIEWER";

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  avatar?: string | null;
  xp?: { xp: number; level: number } | null;
}

export interface DashboardSummary {
  clients: { total: number; active: number; newThisMonth: number };
  invoices: { total: number; newThisMonth: number };
  revenue: {
    total: number;
    thisMonth: number;
    lastMonth: number;
    changePercent: number | null;
  };
  outstanding: { count: number; amount: number };
  overdue: { count: number; amount: number };
  failedEmails: number;
}