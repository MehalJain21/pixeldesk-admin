const prisma = require("../config/prisma");
const { logAudit } = require("../utils/audit");
const { awardXp } = require("../services/gamification.service");
const {
  generateInvoiceNumber,
  cleanItems,
  calculateTotal,
  markOverdueInvoices,
} = require("../services/invoice.service");

const VALID_STATUS = ["DRAFT", "SENT", "PAID", "OVERDUE"];
const SORT_FIELDS = ["invoiceNumber", "total", "dueDate", "status", "createdAt"];

// Which status can change into which
const TRANSITIONS = {
  DRAFT: ["SENT"],
  SENT: ["PAID", "OVERDUE"],
  OVERDUE: ["PAID"],
  PAID: [],
};

// GET /api/invoices?status=&clientId=&search=&page=&limit=&sortBy=&order=
async function listInvoices(req, res) {
  try {
    await markOverdueInvoices();

    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 10, 1), 100);
    const { status, search } = req.query;

    const sortBy = SORT_FIELDS.includes(req.query.sortBy)
      ? req.query.sortBy
      : "createdAt";
    const order = req.query.order === "asc" ? "asc" : "desc";

    const where = { deletedAt: null };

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

    if (search) {
      where.OR = [
        { invoiceNumber: { contains: search, mode: "insensitive" } },
        { client: { name: { contains: search, mode: "insensitive" } } },
      ];
    }

    const [invoices, total] = await prisma.$transaction([
      prisma.invoice.findMany({
        where,
        orderBy: { [sortBy]: order },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          client: { select: { id: true, name: true, email: true } },
          _count: { select: { items: true } },
        },
      }),
      prisma.invoice.count({ where }),
    ]);

    res.json({
      data: invoices,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Something went wrong" });
  }
}

// GET /api/invoices/:id
async function getInvoice(req, res) {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ message: "Invalid invoice id" });
    }

    await markOverdueInvoices();

    const invoice = await prisma.invoice.findFirst({
      where: { id, deletedAt: null },
      include: {
        client: true,
        items: true,
      },
    });

    if (!invoice) {
      return res.status(404).json({ message: "Invoice not found" });
    }

    res.json({ invoice });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Something went wrong" });
  }
}

// POST /api/invoices
async function createInvoice(req, res) {
  try {
    const { clientId, dueDate, items } = req.body;

    const cid = parseInt(clientId);
    if (isNaN(cid)) {
      return res.status(400).json({ message: "clientId is required" });
    }

    const due = new Date(dueDate);
    if (!dueDate || isNaN(due.getTime())) {
      return res.status(400).json({ message: "A valid dueDate is required" });
    }

    const checked = cleanItems(items);
    if (checked.error) {
      return res.status(400).json({ message: checked.error });
    }

    const client = await prisma.client.findFirst({
      where: { id: cid, deletedAt: null },
    });
    if (!client) {
      return res.status(404).json({ message: "Client not found" });
    }

    const total = calculateTotal(checked.items);

    // Number and invoice are created together, in one transaction
    const invoice = await prisma.$transaction(async (tx) => {
      const invoiceNumber = await generateInvoiceNumber(tx);

      return tx.invoice.create({
        data: {
          invoiceNumber,
          clientId: cid,
          dueDate: due,
          total,
          items: { create: checked.items },
        },
        include: {
          items: true,
          client: { select: { id: true, name: true, email: true } },
        },
      });
    });

    await logAudit(req.user.id, "CREATE", "Invoice", invoice.id, {
      invoiceNumber: invoice.invoiceNumber,
      total,
    });

       const reward = await awardXp(req.user.id, "INVOICE_CREATED");

    res.status(201).json({ message: "Invoice created", invoice, reward });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Something went wrong" });
  }
}

// PUT /api/invoices/:id   (only DRAFT invoices can be edited)
async function updateInvoice(req, res) {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ message: "Invalid invoice id" });
    }

    const existing = await prisma.invoice.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) {
      return res.status(404).json({ message: "Invoice not found" });
    }

    if (existing.status !== "DRAFT") {
      return res
        .status(400)
        .json({ message: "Only draft invoices can be edited" });
    }

    const { clientId, dueDate, items } = req.body;
    const data = {};
    let newItems = null;

    if (clientId !== undefined) {
      const cid = parseInt(clientId);
      const client = await prisma.client.findFirst({
        where: { id: cid, deletedAt: null },
      });
      if (!client) {
        return res.status(404).json({ message: "Client not found" });
      }
      data.clientId = cid;
    }

    if (dueDate !== undefined) {
      const due = new Date(dueDate);
      if (isNaN(due.getTime())) {
        return res.status(400).json({ message: "dueDate is not valid" });
      }
      data.dueDate = due;
    }

    if (items !== undefined) {
      const checked = cleanItems(items);
      if (checked.error) {
        return res.status(400).json({ message: checked.error });
      }
      newItems = checked.items;
      data.total = calculateTotal(newItems);
    }

    if (Object.keys(data).length === 0) {
      return res.status(400).json({ message: "Nothing to update" });
    }

    const invoice = await prisma.$transaction(async (tx) => {
      if (newItems) {
        // Remove old items, then add the new list
        await tx.invoiceItem.deleteMany({ where: { invoiceId: id } });
        data.items = { create: newItems };
      }

      return tx.invoice.update({
        where: { id },
        data,
        include: {
          items: true,
          client: { select: { id: true, name: true, email: true } },
        },
      });
    });

    await logAudit(req.user.id, "UPDATE", "Invoice", id, {
      invoiceNumber: invoice.invoiceNumber,
    });

    res.json({ message: "Invoice updated", invoice });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Something went wrong" });
  }
}

// PATCH /api/invoices/:id/status
async function updateInvoiceStatus(req, res) {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ message: "Invalid invoice id" });
    }

    const { status } = req.body;
    if (!VALID_STATUS.includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const existing = await prisma.invoice.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) {
      return res.status(404).json({ message: "Invoice not found" });
    }

    if (!TRANSITIONS[existing.status].includes(status)) {
      return res.status(400).json({
        message: `Cannot change status from ${existing.status} to ${status}`,
      });
    }

    const data = { status };
    if (status === "PAID") {
      data.paidAt = new Date();
    }

    const invoice = await prisma.invoice.update({
      where: { id },
      data,
      include: { client: { select: { id: true, name: true, email: true } } },
    });

    await logAudit(req.user.id, "STATUS_CHANGE", "Invoice", id, {
      from: existing.status,
      to: status,
    });

      const reward =
      status === "PAID" ? await awardXp(req.user.id, "INVOICE_PAID") : null;

    res.json({ message: `Invoice marked as ${status}`, invoice, reward });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Something went wrong" });
  }
}

// DELETE /api/invoices/:id   (soft delete)
async function deleteInvoice(req, res) {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ message: "Invalid invoice id" });
    }

    const existing = await prisma.invoice.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) {
      return res.status(404).json({ message: "Invoice not found" });
    }

    if (existing.status === "PAID") {
      return res
        .status(400)
        .json({ message: "Paid invoices cannot be deleted" });
    }

    await prisma.invoice.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    await logAudit(req.user.id, "DELETE", "Invoice", id, {
      invoiceNumber: existing.invoiceNumber,
    });

    res.json({ message: "Invoice moved to trash" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Something went wrong" });
  }
}

module.exports = {
  listInvoices,
  getInvoice,
  createInvoice,
  updateInvoice,
  updateInvoiceStatus,
  deleteInvoice,
};