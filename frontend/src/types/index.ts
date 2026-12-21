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

export type ClientStatus = "ACTIVE" | "INACTIVE" | "LEAD";

export interface Client {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  company: string | null;
  address: string | null;
  status: ClientStatus;
  healthScore: number;
  createdAt: string;
  _count?: { invoices: number };
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}


export interface InvoiceItem {
  id: number;
  description: string;
  quantity: number;
  price: string | number;
}

export interface InvoiceClient {
  id: number;
  name: string;
  email: string;
}

export interface Invoice {
  id: number;
  invoiceNumber: string;
  clientId: number;
  status: InvoiceStatus;
  total: string | number;
  issueDate: string;
  dueDate: string;
  paidAt: string | null;
  createdAt: string;
  client?: InvoiceClient;
  items?: InvoiceItem[];
  _count?: { items: number };
}


export type EmailStatus = "SENT" | "FAILED";

export interface EmailLog {
  id: number;
  clientId: number | null;
  invoiceId: number | null;
  toEmail: string;
  subject: string;
  status: EmailStatus;
  error: string | null;
  attempts: number;
  sentAt: string;
  body?: string;
  client?: { id: number; name: string; email?: string } | null;
  invoice?: { id: number; invoiceNumber: string; status?: InvoiceStatus } | null;
}

export interface EmailStats {
  total: number;
  sent: number;
  failed: number;
}

export type TrashType = "clients" | "invoices";

export interface TrashItem {
  type: TrashType;
  id: number;
  title: string;
  subtitle: string;
  detail?: string | null;
  invoiceCount?: number;
  amount?: number;
  status?: InvoiceStatus;
  clientInTrash?: boolean;
  deletedAt: string;
}

export interface Reward {
  gained: number;
  reason: string;
  xp: number;
  level: number;
  leveledUp: boolean;
  newBadges: { name: string; icon: string }[];
}

export interface BadgeInfo {
  id: number;
  name: string;
  description: string;
  icon: string;
  xpRequired: number;
  earned: boolean;
  earnedAt: string | null;
}

export interface XpRule {
  reason: string;
  label: string;
  xp: number;
}

export interface XpProgress {
  xp: number;
  level: number;
  xpInLevel: number;
  xpPerLevel: number;
  badges: BadgeInfo[];
  nextBadge: BadgeInfo | null;
  rules: XpRule[];
}

export interface LeaderboardRow {
  rank: number;
  userId: number;
  name: string;
  role: Role;
  xp: number;
  level: number;
}