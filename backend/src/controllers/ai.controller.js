const prisma = require("../config/prisma"); // <-- change this line if your path is different
const { askAI } = require("../services/ai.service");

const CURRENCY = "₹";

function money(value) {
  return `${CURRENCY}${Number(value).toLocaleString("en-IN")}`;
}

function niceDate(date) {
  return new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// ---------- 1. AI email writer ----------
async function writeInvoiceEmail(req, res) {
  try {
    const id = Number(req.params.invoiceId);

    const invoice = await prisma.invoice.findFirst({
      where: { id, deletedAt: null },
      include: { client: true, items: true },
    });

    if (!invoice) {
      return res.status(404).json({ message: "Invoice not found" });
    }

    const tone = ["friendly", "formal", "firm"].includes(req.body?.tone)
      ? req.body.tone
      : "friendly";

    const itemsText = invoice.items
      .map((i) => `- ${i.description}: ${i.quantity} x ${money(i.price)}`)
      .join("\n");

    const prompt = `
You write short business emails for a small company.
Write an email to a client about an invoice.

Tone: ${tone}
Client name: ${invoice.client.name}
Client company: ${invoice.client.company || "not given"}
Invoice number: ${invoice.invoiceNumber}
Invoice status: ${invoice.status}
Purpose of the email: ${
  invoice.status === "PAID"
    ? "thank the client for the payment"
    : invoice.status === "DRAFT"
    ? "send the new invoice to the client"
    : "politely remind the client to pay before the due date"
}
Total amount: ${money(invoice.total)}
Issue date: ${niceDate(invoice.issueDate)}
Due date: ${niceDate(invoice.dueDate)}
Items:
${itemsText}

Rules:
- Use only the facts above. Do not invent anything (no bank details, no links, no phone numbers).
- Keep the email body under 120 words.
- End with the sign-off "Team PixelDesk".
- Reply in exactly this format:
SUBJECT: <one line subject>
BODY:
<email body>
`;

    const text = await askAI(prompt);

    const subjectMatch = text.match(/SUBJECT:\s*(.*)/i);
    const bodyMatch = text.split(/BODY:\s*/i)[1];

    res.json({
      subject: subjectMatch ? subjectMatch[1].trim() : `Invoice ${invoice.invoiceNumber}`,
      body: (bodyMatch || text).trim(),
    });
  } catch (error) {
    console.error("AI email error:", error.message);
    res.status(500).json({ message: "AI could not write the email. Try again." });
  }
}

// ---------- 2. AI client summary ----------
async function summarizeClient(req, res) {
  try {
    const id = Number(req.params.clientId);

    const client = await prisma.client.findFirst({
      where: { id, deletedAt: null },
      include: {
        invoices: {
          where: { deletedAt: null },
          orderBy: { createdAt: "desc" },
          take: 20,
        },

                emailLogs: { orderBy: { id: "desc" }, take: 10 },

      },
    });

    if (!client) {
      return res.status(404).json({ message: "Client not found" });
    }

    const now = new Date();
    const invoiceLines = client.invoices
      .map((inv) => {
        const overdue = !inv.paidAt && new Date(inv.dueDate) < now ? " (OVERDUE)" : "";
        return `- ${inv.invoiceNumber}: ${inv.status}, ${money(inv.total)}, due ${niceDate(inv.dueDate)}${overdue}`;
      })
      .join("\n");

    const prompt = `
You help a small business understand its clients.
Write a short summary (max 70 words) of this client in simple English.
Mention: relationship status, payment behaviour, and one suggested next action.
Use only the facts below. Do not invent anything.

Client: ${client.name}
Company: ${client.company || "not given"}
Status: ${client.status}
Health score: ${client.healthScore}/100
Client since: ${niceDate(client.createdAt)}
Emails sent or tried: ${client.emailLogs.length}
Invoices (${client.invoices.length}):
${invoiceLines || "No invoices yet"}
`;

    const summary = await askAI(prompt);
    res.json({ summary });
  } catch (error) {
    console.error("AI summary error:", error.message);
    res.status(500).json({ message: "AI could not make the summary. Try again." });
  }
}

// ---------- 3. AI dashboard insights ----------
async function dashboardInsights(req, res) {
  try {
    const now = new Date();

    const [clientGroups, invoiceGroups, emailGroups, overdue] = await Promise.all([
      prisma.client.groupBy({
        by: ["status"],
        where: { deletedAt: null },
        _count: { _all: true },
      }),
      prisma.invoice.groupBy({
        by: ["status"],
        where: { deletedAt: null },
        _count: { _all: true },
        _sum: { total: true },
      }),
      prisma.emailLog.groupBy({
        by: ["status"],
        _count: { _all: true },
      }),
      prisma.invoice.aggregate({
        where: { deletedAt: null, paidAt: null, dueDate: { lt: now } },
        _count: { _all: true },
        _sum: { total: true },
      }),
    ]);

    const clientsText = clientGroups
      .map((g) => `${g.status}: ${g._count._all}`)
      .join(", ");
    const invoicesText = invoiceGroups
      .map((g) => `${g.status}: ${g._count._all} invoices, ${money(g._sum.total || 0)}`)
      .join("\n");
    const emailsText = emailGroups
      .map((g) => `${g.status}: ${g._count._all}`)
      .join(", ");

    const prompt = `
You are a business helper inside an admin panel.
Look at the numbers and give exactly 3 short tips (each under 25 words).
Use simple English. Use only the numbers below. Do not invent numbers.
Start each tip on a new line with "- ".

Clients by status: ${clientsText || "none"}
Invoices by status:
${invoicesText || "none"}
Overdue and unpaid: ${overdue._count._all} invoices, ${money(overdue._sum.total || 0)}
Emails by status: ${emailsText || "none"}
`;

    const text = await askAI(prompt);

    const tips = text
      .split("\n")
      .map((line) => line.replace(/^[-*•]\s*/, "").trim())
      .filter(Boolean)
      .slice(0, 3);

    res.json({ tips });
  } catch (error) {
    console.error("AI insights error:", error.message);
    res.status(500).json({ message: "AI could not make insights. Try again." });
  }
}

module.exports = { writeInvoiceEmail, summarizeClient, dashboardInsights };