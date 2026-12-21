const prisma = require("../config/prisma");
const { logAudit } = require("../utils/audit");
const { awardXp } = require("../services/gamification.service");

const VALID_STATUS = ["ACTIVE", "INACTIVE", "LEAD"];
const SORT_FIELDS = ["name", "company", "status", "createdAt"];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// GET /api/clients?search=&status=&page=&limit=&sortBy=&order=
async function listClients(req, res) {
  try {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 10, 1), 100);
    const { search, status } = req.query;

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

    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
        { company: { contains: search, mode: "insensitive" } },
      ];
    }

    const [clients, total] = await prisma.$transaction([
      prisma.client.findMany({
        where,
        orderBy: { [sortBy]: order },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          tags: { include: { tag: true } },
          _count: { select: { invoices: true } },
        },
      }),
      prisma.client.count({ where }),
    ]);

    res.json({
      data: clients,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Something went wrong" });
  }
}

// GET /api/clients/:id
async function getClient(req, res) {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ message: "Invalid client id" });
    }

    const client = await prisma.client.findFirst({
      where: { id, deletedAt: null },
      include: {
        tags: { include: { tag: true } },
        notes: { orderBy: { createdAt: "desc" } },
        invoices: {
          where: { deletedAt: null },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!client) {
      return res.status(404).json({ message: "Client not found" });
    }

    res.json({ client });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Something went wrong" });
  }
}

// POST /api/clients
async function createClient(req, res) {
  try {
    const { name, email, phone, company, address, status } = req.body;

    if (!name || !email) {
      return res.status(400).json({ message: "Name and email are required" });
    }

    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({ message: "Email is not valid" });
    }

    if (status && !VALID_STATUS.includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const cleanEmail = email.toLowerCase().trim();

    const existing = await prisma.client.findFirst({
      where: { email: cleanEmail, deletedAt: null },
    });

    if (existing) {
      return res
        .status(409)
        .json({ message: "A client with this email already exists" });
    }

    const client = await prisma.client.create({
      data: {
        name: name.trim(),
        email: cleanEmail,
        phone,
        company,
        address,
        status,
      },
    });

    await logAudit(req.user.id, "CREATE", "Client", client.id, {
      name: client.name,
    });

        const reward = await awardXp(req.user.id, "CLIENT_CREATED");

    res.status(201).json({ message: "Client created", client, reward });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Something went wrong" });
  }
}

// PUT /api/clients/:id
async function updateClient(req, res) {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ message: "Invalid client id" });
    }

    const existing = await prisma.client.findFirst({
      where: { id, deletedAt: null },
    });

    if (!existing) {
      return res.status(404).json({ message: "Client not found" });
    }

    const { name, email, phone, company, address, status } = req.body;
    const data = {};

    if (name !== undefined) {
      if (!name.trim()) {
        return res.status(400).json({ message: "Name cannot be empty" });
      }
      data.name = name.trim();
    }

    if (email !== undefined) {
      if (!EMAIL_REGEX.test(email)) {
        return res.status(400).json({ message: "Email is not valid" });
      }
      const cleanEmail = email.toLowerCase().trim();

      const duplicate = await prisma.client.findFirst({
        where: { email: cleanEmail, deletedAt: null, NOT: { id } },
      });
      if (duplicate) {
        return res
          .status(409)
          .json({ message: "A client with this email already exists" });
      }
      data.email = cleanEmail;
    }

    if (status !== undefined) {
      if (!VALID_STATUS.includes(status)) {
        return res.status(400).json({ message: "Invalid status" });
      }
      data.status = status;
    }

    if (phone !== undefined) data.phone = phone;
    if (company !== undefined) data.company = company;
    if (address !== undefined) data.address = address;

    if (Object.keys(data).length === 0) {
      return res.status(400).json({ message: "Nothing to update" });
    }

    const client = await prisma.client.update({ where: { id }, data });

    await logAudit(req.user.id, "UPDATE", "Client", id, { changed: data });

    res.json({ message: "Client updated", client });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Something went wrong" });
  }
}

// DELETE /api/clients/:id  (soft delete: goes to Trash)
async function deleteClient(req, res) {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ message: "Invalid client id" });
    }

    const existing = await prisma.client.findFirst({
      where: { id, deletedAt: null },
    });

    if (!existing) {
      return res.status(404).json({ message: "Client not found" });
    }

    await prisma.client.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    await logAudit(req.user.id, "DELETE", "Client", id, {
      name: existing.name,
    });

    res.json({ message: "Client moved to trash" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Something went wrong" });
  }
}

// GET /api/clients/export  (downloads a CSV file)
async function exportClients(req, res) {
  try {
    const clients = await prisma.client.findMany({
      where: { deletedAt: null },
      orderBy: { createdAt: "desc" },
    });

    // Wrap each value in quotes so commas inside text do not break the file
    const clean = (value) =>
      `"${String(value ?? "").replace(/"/g, '""')}"`;

    const header = "ID,Name,Email,Phone,Company,Address,Status,Created At";

    const rows = clients.map((c) =>
      [
        c.id,
        clean(c.name),
        clean(c.email),
        clean(c.phone),
        clean(c.company),
        clean(c.address),
        c.status,
        c.createdAt.toISOString(),
      ].join(",")
    );

    const csv = [header, ...rows].join("\n");

    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", "attachment; filename=clients.csv");
    res.send(csv);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Something went wrong" });
  }
}

module.exports = {
  listClients,
  getClient,
  createClient,
  updateClient,
  deleteClient,
  exportClients,
};