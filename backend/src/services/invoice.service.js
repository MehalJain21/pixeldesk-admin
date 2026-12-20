const prisma = require("../config/prisma");

// Makes numbers like INV-2026-0001, INV-2026-0002 ...
async function generateInvoiceNumber(tx) {
  const year = new Date().getFullYear();
  const prefix = `INV-${year}-`;

  // We also count deleted invoices, so a number is never used twice
  const last = await tx.invoice.findFirst({
    where: { invoiceNumber: { startsWith: prefix } },
    orderBy: { invoiceNumber: "desc" },
    select: { invoiceNumber: true },
  });

  const next = last ? parseInt(last.invoiceNumber.split("-")[2]) + 1 : 1;

  return `${prefix}${String(next).padStart(4, "0")}`;
}

// Checks the items sent by the user and returns clean items
function cleanItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return { error: "At least one item is required" };
  }

  const cleaned = [];

  for (const item of items) {
    const description = String(item.description || "").trim();
    const quantity = Number(item.quantity);
    const price = Number(item.price);

    if (!description) {
      return { error: "Every item needs a description" };
    }
    if (!Number.isInteger(quantity) || quantity < 1) {
      return { error: "Quantity must be a whole number, 1 or more" };
    }
    if (isNaN(price) || price < 0) {
      return { error: "Price must be 0 or more" };
    }

    cleaned.push({ description, quantity, price });
  }

  return { items: cleaned };
}

// Total of all items (we count in paise so decimals stay exact)
function calculateTotal(items) {
  const paise = items.reduce(
    (sum, item) => sum + Math.round(item.price * 100) * item.quantity,
    0
  );
  return paise / 100;
}

// SENT invoices whose due date has passed become OVERDUE
async function markOverdueInvoices() {
  await prisma.invoice.updateMany({
    where: {
      status: "SENT",
      dueDate: { lt: new Date() },
      deletedAt: null,
    },
    data: { status: "OVERDUE" },
  });
}

module.exports = {
  generateInvoiceNumber,
  cleanItems,
  calculateTotal,
  markOverdueInvoices,
};