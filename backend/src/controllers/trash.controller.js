const prisma = require("../config/prisma");
const { logAudit } = require("../utils/audit");

const TYPES = ["clients", "invoices"];

// Checks the address parts. Sends the error itself and returns null if wrong
function readParams(req, res) {
  const { type } = req.params;
  const id = parseInt(req.params.id);

  if (!TYPES.includes(type)) {
    res.status(400).json({ message: "Type must be clients or invoices" });
    return null;
  }

  if (isNaN(id)) {
    res.status(400).json({ message: "Invalid id" });
    return null;
  }

  return { type, id };
}

// GET /api/trash
async function listTrash(req, res) {
  try {
    const [clients, invoices] = await Promise.all([
      prisma.client.findMany({
        where: { deletedAt: { not: null } },
        orderBy: { deletedAt: "desc" },
        take: 100,
        include: { _count: { select: { invoices: true } } },
      }),
      prisma.invoice.findMany({
        where: { deletedAt: { not: null } },
        orderBy: { deletedAt: "desc" },
        take: 100,
        include: { client: { select: { id: true, name: true, deletedAt: true } } },
      }),
    ]);

    // Both kinds in one list, newest deleted first
    const items = [
      ...clients.map((client) => ({
        type: "clients",
        id: client.id,
        title: client.name,
        subtitle: client.email,
        detail: client.company,
        invoiceCount: client._count.invoices,
        deletedAt: client.deletedAt,
      })),
      ...invoices.map((invoice) => ({
        type: "invoices",
        id: invoice.id,
        title: invoice.invoiceNumber,
        subtitle: invoice.client.name,
        amount: Number(invoice.total),
        status: invoice.status,
        clientInTrash: Boolean(invoice.client.deletedAt),
        deletedAt: invoice.deletedAt,
      })),
    ].sort((a, b) => b.deletedAt - a.deletedAt);

    res.json({ data: items });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Something went wrong" });
  }
}

// POST /api/trash/:type/:id/restore
async function restoreItem(req, res) {
  try {
    const params = readParams(req, res);
    if (!params) return;
    const { type, id } = params;

    if (type === "clients") {
      const client = await prisma.client.findFirst({
        where: { id, deletedAt: { not: null } },
      });

      if (!client) {
        return res.status(404).json({ message: "Client not found in trash" });
      }

      // Two active clients must not share an email
      const duplicate = await prisma.client.findFirst({
        where: { email: client.email, deletedAt: null },
      });

      if (duplicate) {
        return res
          .status(409)
          .json({ message: "Another active client already uses this email" });
      }

      await prisma.client.update({ where: { id }, data: { deletedAt: null } });
      await logAudit(req.user.id, "RESTORE", "Client", id, { name: client.name });

      return res.json({ message: "Client restored" });
    }

    const invoice = await prisma.invoice.findFirst({
      where: { id, deletedAt: { not: null } },
      include: { client: true },
    });

    if (!invoice) {
      return res.status(404).json({ message: "Invoice not found in trash" });
    }

    // An invoice cannot live without its client
    if (invoice.client.deletedAt) {
      return res.status(400).json({
        message: "The client of this invoice is in the trash. Restore the client first.",
      });
    }

    await prisma.invoice.update({ where: { id }, data: { deletedAt: null } });
    await logAudit(req.user.id, "RESTORE", "Invoice", id, {
      invoiceNumber: invoice.invoiceNumber,
    });

    res.json({ message: "Invoice restored" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Something went wrong" });
  }
}

// DELETE /api/trash/:type/:id  (erases for good, Admin only)
async function deleteForever(req, res) {
  try {
    const params = readParams(req, res);
    if (!params) return;
    const { type, id } = params;

    if (type === "clients") {
      const client = await prisma.client.findFirst({
        where: { id, deletedAt: { not: null } },
      });

      if (!client) {
        return res.status(404).json({ message: "Client not found in trash" });
      }

      // Invoices are money records, so a client who has them is never erased
      const invoiceCount = await prisma.invoice.count({ where: { clientId: id } });

      if (invoiceCount > 0) {
        return res.status(400).json({
          message: `This client has ${invoiceCount} invoice(s) on record, so it cannot be erased. Keep it in the trash.`,
        });
      }

      await prisma.client.delete({ where: { id } });
      await logAudit(req.user.id, "DELETE_FOREVER", "Client", id, {
        name: client.name,
      });

      return res.json({ message: "Client erased for good" });
    }

    const invoice = await prisma.invoice.findFirst({
      where: { id, deletedAt: { not: null } },
    });

    if (!invoice) {
      return res.status(404).json({ message: "Invoice not found in trash" });
    }

    // The items go with it (cascade). Email logs stay, but lose the link
    await prisma.invoice.delete({ where: { id } });
    await logAudit(req.user.id, "DELETE_FOREVER", "Invoice", id, {
      invoiceNumber: invoice.invoiceNumber,
    });

    res.json({ message: "Invoice erased for good" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Something went wrong" });
  }
}

module.exports = { listTrash, restoreItem, deleteForever };