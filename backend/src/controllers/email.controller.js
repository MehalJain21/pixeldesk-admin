const prisma = require("../config/prisma");
const { logAudit } = require("../utils/audit");
const { awardXp } = require("../services/gamification.service");
const {
  sendAndLog,
  resendLog,
  buildInvoiceEmail,
} = require("../services/email.service");

const VALID_STATUS = ["SENT", "FAILED"];

// GET /api/email-logs?status=&clientId=&invoiceId=&search=&from=&to=&page=&limit=
async function listEmailLogs(req, res) {
  try {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 10, 1), 100);
    const order = req.query.order === "asc" ? "asc" : "desc";
    const { status, search, from, to } = req.query;

    const where = {};

    if (status) {
      if (!VALID_STATUS.includes(status)) {
        return res.status(400).json({ message: "Invalid status" });
      }
      where.status = status;
    }

    if (req.query.clientId) {
      const clientId = parseInt(req.query.clientId);
      if (isNaN(clientId)) {
        return res.status(400).json({ message: "Invalid client id" });
      }
      where.clientId = clientId;
    }

    if (req.query.invoiceId) {
      const invoiceId = parseInt(req.query.invoiceId);
      if (isNaN(invoiceId)) {
        return res.status(400).json({ message: "Invalid invoice id" });
      }
      where.invoiceId = invoiceId;
    }

    if (search) {
      where.OR = [
        { toEmail: { contains: search, mode: "insensitive" } },
        { subject: { contains: search, mode: "insensitive" } },
      ];
    }

    if (from || to) {
      where.sentAt = {};
      if (from) {
        const fromDate = new Date(from);
        if (isNaN(fromDate.getTime())) {
          return res.status(400).json({ message: "from date is not valid" });
        }
        where.sentAt.gte = fromDate;
      }
      if (to) {
        const toDate = new Date(to);
        if (isNaN(toDate.getTime())) {
          return res.status(400).json({ message: "to date is not valid" });
        }
        toDate.setUTCHours(23, 59, 59, 999); // include the whole last day
        where.sentAt.lte = toDate;
      }
    }

    const [logs, total] = await prisma.$transaction([
      prisma.emailLog.findMany({
        where,
        orderBy: { sentAt: order },
        skip: (page - 1) * limit,
        take: limit,
        // No body here: the list stays light. Body comes with the single log.
        select: {
          id: true,
          clientId: true,
          invoiceId: true,
          toEmail: true,
          subject: true,
          status: true,
          error: true,
          attempts: true,
          sentAt: true,
          client: { select: { id: true, name: true } },
          invoice: { select: { id: true, invoiceNumber: true } },
        },
      }),
      prisma.emailLog.count({ where }),
    ]);

    res.json({
      data: logs,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Something went wrong" });
  }
}

// GET /api/email-logs/stats
async function emailStats(req, res) {
  try {
    const groups = await prisma.emailLog.groupBy({
      by: ["status"],
      _count: { _all: true },
    });

    const stats = { total: 0, sent: 0, failed: 0 };

    for (const g of groups) {
      stats.total += g._count._all;
      if (g.status === "SENT") stats.sent = g._count._all;
      if (g.status === "FAILED") stats.failed = g._count._all;
    }

    res.json({ stats });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Something went wrong" });
  }
}

// GET /api/email-logs/:id
async function getEmailLog(req, res) {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ message: "Invalid email log id" });
    }

    const log = await prisma.emailLog.findUnique({
      where: { id },
      include: {
        client: { select: { id: true, name: true, email: true } },
        invoice: { select: { id: true, invoiceNumber: true, status: true } },
      },
    });

    if (!log) {
      return res.status(404).json({ message: "Email log not found" });
    }

    res.json({ log });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Something went wrong" });
  }
}

// POST /api/email-logs/:id/resend
async function resendEmail(req, res) {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ message: "Invalid email log id" });
    }

    const log = await prisma.emailLog.findUnique({ where: { id } });
    if (!log) {
      return res.status(404).json({ message: "Email log not found" });
    }

    const updated = await resendLog(log);

    // If this was an invoice email and the invoice is still a draft,
    // it is really sent now, so we change its status
    if (updated.status === "SENT" && updated.invoiceId) {
      await prisma.invoice.updateMany({
        where: { id: updated.invoiceId, status: "DRAFT", deletedAt: null },
        data: { status: "SENT" },
      });
    }

    await logAudit(req.user.id, "RESEND_EMAIL", "EmailLog", id, {
      result: updated.status,
      attempts: updated.attempts,
    });

    if (updated.status === "FAILED") {
      return res.status(502).json({
        message: "Email failed again. You can try once more later.",
        log: updated,
      });
    }

     // Only fixing a failed email earns XP, so resending good emails cannot be farmed
    const reward =
      log.status === "FAILED" ? await awardXp(req.user.id, "EMAIL_FIXED") : null;

    res.json({ message: "Email sent again", log: updated, reward });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Something went wrong" });
  }
}
// GET /api/email-logs/:id/download  (gives an .eml file)
async function downloadEmail(req, res) {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ message: "Invalid email log id" });
    }

    const log = await prisma.emailLog.findUnique({ where: { id } });
    if (!log) {
      return res.status(404).json({ message: "Email log not found" });
    }

    // Headers must be on one line
    const oneLine = (text) => String(text).replace(/[\r\n]+/g, " ");

    const content = [
      `From: ${oneLine(process.env.EMAIL_FROM || "PixelDesk")}`,
      `To: ${oneLine(log.toEmail)}`,
      `Subject: ${oneLine(log.subject)}`,
      `Date: ${log.sentAt.toUTCString()}`,
      "MIME-Version: 1.0",
      'Content-Type: text/html; charset="UTF-8"',
      "",
      log.body,
    ].join("\r\n");

    res.setHeader("Content-Type", "message/rfc822");
    res.setHeader("Content-Disposition", `attachment; filename=email-${id}.eml`);
    res.send(content);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Something went wrong" });
  }
}

// POST /api/invoices/:id/send
async function sendInvoiceEmail(req, res) {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ message: "Invalid invoice id" });
    }

    const invoice = await prisma.invoice.findFirst({
      where: { id, deletedAt: null },
      include: { items: true, client: true },
    });

    if (!invoice) {
      return res.status(404).json({ message: "Invoice not found" });
    }

    if (invoice.client.deletedAt) {
      return res.status(400).json({ message: "This client is in the trash" });
    }

    if (invoice.status === "PAID") {
      return res
        .status(400)
        .json({ message: "Paid invoices do not need to be sent" });
    }

    const { subject, html } = buildInvoiceEmail(invoice);

    const log = await sendAndLog({
      clientId: invoice.clientId,
      invoiceId: invoice.id,
      toEmail: invoice.client.email,
      subject,
      body: html,
    });

    if (log.status === "FAILED") {
      await logAudit(req.user.id, "SEND_INVOICE_FAILED", "Invoice", id, {
        emailLogId: log.id,
      });

      return res.status(502).json({
        message:
          "The email could not be sent. It is saved in Email Logs, so you can resend it.",
        emailLogId: log.id,
        error: log.error,
      });
    }

    // A draft becomes SENT only after the email really went out
    if (invoice.status === "DRAFT") {
      await prisma.invoice.update({ where: { id }, data: { status: "SENT" } });
    }

    await logAudit(req.user.id, "SEND_INVOICE", "Invoice", id, {
      emailLogId: log.id,
    });

      const reward = await awardXp(req.user.id, "INVOICE_SENT");

    res.json({ message: "Invoice sent by email", emailLogId: log.id, reward });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Something went wrong" });
  }
}

module.exports = {
  listEmailLogs,
  emailStats,
  getEmailLog,
  resendEmail,
  downloadEmail,
  sendInvoiceEmail,
};