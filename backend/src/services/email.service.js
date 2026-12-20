const { Resend } = require("resend");
const prisma = require("../config/prisma");

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

// Stops user text from being treated as HTML
function escapeHtml(text) {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function money(value) {
  return Number(value).toFixed(2);
}

// Sends one email. Never throws, always returns { ok, error }
async function deliver(toEmail, subject, html) {
  if (!resend) {
    return {
      ok: false,
      error: "Email service is not configured (RESEND_API_KEY is missing)",
    };
  }

  // In test mode every email goes to one safe address
  const override = process.env.EMAIL_OVERRIDE_TO;
  const to = override || toEmail;

  const finalHtml = override
    ? `<p style="background:#fff3cd;padding:8px;font-family:Arial">
         TEST MODE: this email was meant for ${escapeHtml(toEmail)}
       </p>${html}`
    : html;

  try {
    const { data, error } = await resend.emails.send({
      from: process.env.EMAIL_FROM,
      to,
      subject,
      html: finalHtml,
    });

    if (error) {
      return { ok: false, error: error.message || "Email provider rejected it" };
    }

    return { ok: true, providerId: data.id };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

// Sends an email AND saves it in email_logs (SENT or FAILED)
async function sendAndLog({ clientId, invoiceId, templateId, toEmail, subject, body }) {
  const result = await deliver(toEmail, subject, body);

  return prisma.emailLog.create({
    data: {
      clientId,
      invoiceId,
      templateId,
      toEmail,
      subject,
      body, // the body is always saved, so download and resend always work
      status: result.ok ? "SENT" : "FAILED",
      error: result.ok ? null : result.error,
    },
  });
}

// Tries an old log again and updates the same row
async function resendLog(log) {
  const result = await deliver(log.toEmail, log.subject, log.body);

  return prisma.emailLog.update({
    where: { id: log.id },
    data: {
      status: result.ok ? "SENT" : "FAILED",
      error: result.ok ? null : result.error,
      attempts: { increment: 1 },
      sentAt: new Date(),
    },
  });
}

// The invoice email (subject + html)
function buildInvoiceEmail(invoice) {
  const cell = "padding:8px;border-bottom:1px solid #eee;";

  const rows = invoice.items
    .map(
      (item) => `
      <tr>
        <td style="${cell}">${escapeHtml(item.description)}</td>
        <td style="${cell}text-align:center;">${item.quantity}</td>
        <td style="${cell}text-align:right;">&#8377;${money(item.price)}</td>
        <td style="${cell}text-align:right;">&#8377;${money(item.quantity * Number(item.price))}</td>
      </tr>`
    )
    .join("");

  const dueDate = invoice.dueDate.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const subject = `Invoice ${invoice.invoiceNumber} - due ${dueDate}`;

  const html = `
  <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;">
    <h2 style="color:#16a34a;">Invoice ${escapeHtml(invoice.invoiceNumber)}</h2>
    <p>Hello ${escapeHtml(invoice.client.name)},</p>
    <p>Here is your invoice. Please pay before <b>${dueDate}</b>.</p>
    <table style="width:100%;border-collapse:collapse;">
      <tr style="background:#f3f4f6;">
        <th style="padding:8px;text-align:left;">Item</th>
        <th style="padding:8px;">Qty</th>
        <th style="padding:8px;text-align:right;">Price</th>
        <th style="padding:8px;text-align:right;">Amount</th>
      </tr>
      ${rows}
    </table>
    <h3 style="text-align:right;">Total: &#8377;${money(invoice.total)}</h3>
    <p>Thank you!</p>
  </div>`;

  return { subject, html };
}

module.exports = { sendAndLog, resendLog, buildInvoiceEmail };