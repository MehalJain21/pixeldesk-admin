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

export interface RevenuePoint {
  month: string;
  label: string;
  revenue: number;
  invoices: number;
}

export type InvoiceStatus = "DRAFT" | "SENT" | "PAID" | "OVERDUE";

export interface StatusPoint {
  status: InvoiceStatus;
  count: number;
  amount: number;
}

export interface TopClient {
  rank: number;
  clientId: number;
  name: string;
  company: string | null;
  paidInvoices: number;
  revenue: number;
}

export interface ActivityItem {
  id: number;
  message: string;
  action: string;
  createdAt: string;
}

export interface HeatmapDay {
  date: string;
  count: number;
}