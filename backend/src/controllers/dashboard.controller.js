const prisma = require("../config/prisma");
const { markOverdueInvoices } = require("../services/invoice.service");

const toNumber = (value) => Number(value ?? 0);

// First day of a month in UTC. offset -1 = last month, 1 = next month
function startOfMonth(date, offset = 0) {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1)
  );
}

// GET /api/dashboard/summary
async function getSummary(req, res) {
  try {
    await markOverdueInvoices();

    const now = new Date();
    const thisMonth = startOfMonth(now);
    const lastMonth = startOfMonth(now, -1);
    const nextMonth = startOfMonth(now, 1);

    const notDeleted = { deletedAt: null };
    const paid = { deletedAt: null, status: "PAID" };

    const [
      totalClients,
      activeClients,
      newClients,
      totalInvoices,
      newInvoices,
      revenueAll,
      revenueThis,
      revenueLast,
      outstanding,
      overdue,
      failedEmails,
    ] = await Promise.all([
      prisma.client.count({ where: notDeleted }),
      prisma.client.count({ where: { ...notDeleted, status: "ACTIVE" } }),
      prisma.client.count({
        where: { ...notDeleted, createdAt: { gte: thisMonth } },
      }),
      prisma.invoice.count({ where: notDeleted }),
      prisma.invoice.count({
        where: { ...notDeleted, createdAt: { gte: thisMonth } },
      }),
      prisma.invoice.aggregate({ where: paid, _sum: { total: true } }),
      prisma.invoice.aggregate({
        where: { ...paid, paidAt: { gte: thisMonth, lt: nextMonth } },
        _sum: { total: true },
      }),
      prisma.invoice.aggregate({
        where: { ...paid, paidAt: { gte: lastMonth, lt: thisMonth } },
        _sum: { total: true },
      }),
      prisma.invoice.aggregate({
        where: { ...notDeleted, status: { in: ["SENT", "OVERDUE"] } },
        _sum: { total: true },
        _count: { _all: true },
      }),
      prisma.invoice.aggregate({
        where: { ...notDeleted, status: "OVERDUE" },
        _sum: { total: true },
        _count: { _all: true },
      }),
      prisma.emailLog.count({ where: { status: "FAILED" } }),
    ]);

    const thisRevenue = toNumber(revenueThis._sum.total);
    const lastRevenue = toNumber(revenueLast._sum.total);

    // null means "no last month to compare with"
    const changePercent =
      lastRevenue === 0
        ? null
        : Math.round(((thisRevenue - lastRevenue) / lastRevenue) * 100);

    res.json({
      summary: {
        clients: {
          total: totalClients,
          active: activeClients,
          newThisMonth: newClients,
        },
        invoices: {
          total: totalInvoices,
          newThisMonth: newInvoices,
        },
        revenue: {
          total: toNumber(revenueAll._sum.total),
          thisMonth: thisRevenue,
          lastMonth: lastRevenue,
          changePercent,
        },
        outstanding: {
          count: outstanding._count._all,
          amount: toNumber(outstanding._sum.total),
        },
        overdue: {
          count: overdue._count._all,
          amount: toNumber(overdue._sum.total),
        },
        failedEmails,
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Something went wrong" });
  }
}

// GET /api/dashboard/revenue-monthly?months=6
async function getRevenueMonthly(req, res) {
  try {
    const months = Math.min(Math.max(parseInt(req.query.months) || 6, 1), 12);
    const now = new Date();
    const start = startOfMonth(now, -(months - 1));

    const paidInvoices = await prisma.invoice.findMany({
      where: { deletedAt: null, status: "PAID", paidAt: { gte: start } },
      select: { total: true, paidAt: true },
    });

    // One bucket for every month, so empty months show as 0 on the chart
    const buckets = [];
    for (let i = 0; i < months; i++) {
      const d = startOfMonth(now, -(months - 1) + i);
      buckets.push({
        key: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`,
        label: d.toLocaleString("en-US", {
          month: "short",
          year: "numeric",
          timeZone: "UTC",
        }),
        paise: 0,
        invoices: 0,
      });
    }

    for (const invoice of paidInvoices) {
      const p = invoice.paidAt;
      const key = `${p.getUTCFullYear()}-${String(p.getUTCMonth() + 1).padStart(2, "0")}`;
      const bucket = buckets.find((b) => b.key === key);
      if (bucket) {
        bucket.paise += Math.round(toNumber(invoice.total) * 100);
        bucket.invoices += 1;
      }
    }

    res.json({
      data: buckets.map((b) => ({
        month: b.key,
        label: b.label,
        revenue: b.paise / 100,
        invoices: b.invoices,
      })),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Something went wrong" });
  }
}

// GET /api/dashboard/invoice-status
async function getInvoiceStatus(req, res) {
  try {
    await markOverdueInvoices();

    const groups = await prisma.invoice.groupBy({
      by: ["status"],
      where: { deletedAt: null },
      _count: { _all: true },
      _sum: { total: true },
    });

    // Always return all 4 statuses, even when a status has 0 invoices
    const data = ["DRAFT", "SENT", "PAID", "OVERDUE"].map((status) => {
      const group = groups.find((g) => g.status === status);
      return {
        status,
        count: group ? group._count._all : 0,
        amount: group ? toNumber(group._sum.total) : 0,
      };
    });

    res.json({ data });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Something went wrong" });
  }
}

// GET /api/dashboard/top-clients?limit=5
async function getTopClients(req, res) {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 5, 1), 20);

    const groups = await prisma.invoice.groupBy({
      by: ["clientId"],
      where: { deletedAt: null, status: "PAID" },
      _sum: { total: true },
      _count: { _all: true },
      orderBy: { _sum: { total: "desc" } },
      take: limit,
    });

    const clients = await prisma.client.findMany({
      where: { id: { in: groups.map((g) => g.clientId) } },
      select: { id: true, name: true, company: true },
    });

    const data = groups.map((g, index) => {
      const client = clients.find((c) => c.id === g.clientId);
      return {
        rank: index + 1,
        clientId: g.clientId,
        name: client ? client.name : "Unknown",
        company: client ? client.company : null,
        paidInvoices: g._count._all,
        revenue: toNumber(g._sum.total),
      };
    });

    res.json({ data });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Something went wrong" });
  }
}

const ACTION_WORDS = {
  CREATE: "created",
  UPDATE: "updated",
  DELETE: "deleted",
  STATUS_CHANGE: "changed the status of",
  SEND_INVOICE: "sent",
  SEND_INVOICE_FAILED: "failed to send",
  RESEND_EMAIL: "resent",
  RESTORE: "restored",
  DELETE_FOREVER: "erased for good",
};

// GET /api/dashboard/recent-activity?limit=10
async function getRecentActivity(req, res) {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 10, 1), 50);

    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: limit,
      include: { user: { select: { id: true, name: true } } },
    });

    const data = logs.map((log) => {
      const who = log.user ? log.user.name : "System";
      const verb = ACTION_WORDS[log.action] || log.action.toLowerCase();
      const what = log.entityId ? `${log.entity} #${log.entityId}` : log.entity;

      return {
        id: log.id,
        message: `${who} ${verb} ${what}`,
        action: log.action,
        entity: log.entity,
        entityId: log.entityId,
        user: log.user,
        createdAt: log.createdAt,
      };
    });

    res.json({ data });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Something went wrong" });
  }
}

// GET /api/dashboard/activity-heatmap?days=90
async function getActivityHeatmap(req, res) {
  try {
    const days = Math.min(Math.max(parseInt(req.query.days) || 90, 7), 365);

    const start = new Date();
    start.setUTCHours(0, 0, 0, 0);
    start.setUTCDate(start.getUTCDate() - (days - 1));

    const logs = await prisma.auditLog.findMany({
      where: { createdAt: { gte: start } },
      select: { createdAt: true },
    });

    const counts = {};
    for (const log of logs) {
      const key = log.createdAt.toISOString().slice(0, 10);
      counts[key] = (counts[key] || 0) + 1;
    }

    // One row for every day, even days with 0 activity
    const data = [];
    for (let i = 0; i < days; i++) {
      const d = new Date(start.getTime());
      d.setUTCDate(d.getUTCDate() + i);
      const key = d.toISOString().slice(0, 10);
      data.push({ date: key, count: counts[key] || 0 });
    }

    res.json({ data });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Something went wrong" });
  }
}

module.exports = {
  getSummary,
  getRevenueMonthly,
  getInvoiceStatus,
  getTopClients,
  getRecentActivity,
  getActivityHeatmap,
};