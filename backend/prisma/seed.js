require("dotenv").config();
const { PrismaClient } = require("@prisma/client");
const {
  generateInvoiceNumber,
  calculateTotal,
} = require("../src/services/invoice.service");

const prisma = new PrismaClient();

const DAY = 24 * 60 * 60 * 1000;

function rand(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick(list) {
  return list[rand(0, list.length - 1)];
}

// A random date inside a month (monthsAgo = 0 means this month)
function dateInMonth(monthsAgo) {
  const now = new Date();
  const maxDay = monthsAgo === 0 ? Math.max(1, now.getUTCDate() - 1) : 27;
  return new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth() - monthsAgo,
      rand(1, maxDay),
      rand(6, 18),
      rand(0, 59)
    )
  );
}

const CLIENTS = [
  { name: "Neha Desai", company: "Desai Textiles", status: "ACTIVE" },
  { name: "Karan Joshi", company: "Joshi Logistics", status: "ACTIVE" },
  { name: "Sneha Trivedi", company: "Bloom Cafe", status: "ACTIVE" },
  { name: "Vikram Solanki", company: "Solanki Motors", status: "ACTIVE" },
  { name: "Pooja Rana", company: "Rana Pharma", status: "LEAD" },
  { name: "Harsh Vyas", company: "Vyas Builders", status: "ACTIVE" },
  { name: "Isha Bhatt", company: "Bhatt Events", status: "INACTIVE" },
  { name: "Manav Parikh", company: "Parikh Foods", status: "ACTIVE" },
];

const SERVICES = [
  ["Website design", 18000],
  ["Logo and branding", 7000],
  ["SEO package", 4500],
  ["Mobile app screens", 22000],
  ["Monthly maintenance", 3000],
  ["Hosting and domain", 2500],
  ["Admin panel", 30000],
];

async function main() {
  const clientCount = await prisma.client.count();
  if (clientCount >= 8) {
    console.log("Demo data already exists. Nothing to do.");
    return;
  }

  const admin = await prisma.user.findFirst({ orderBy: { id: "asc" } });
  if (!admin) {
    console.log("Register a user first, then run the seed again.");
    return;
  }

  // 1. Clients (example.com emails, so no real person is ever emailed)
  for (const c of CLIENTS) {
    const email = `${c.name.toLowerCase().replace(" ", ".")}@example.com`;
    await prisma.client.create({ data: { ...c, email } });
  }

  const clients = await prisma.client.findMany({ where: { deletedAt: null } });

  // 2. Invoices spread over the last 6 months
  let created = 0;

  for (let monthsAgo = 5; monthsAgo >= 0; monthsAgo--) {
    const growth = 1 + (5 - monthsAgo) * 0.15; // amounts grow a little each month
    const count = rand(3, 5);

    for (let n = 0; n < count; n++) {
      const items = [];
      for (let k = 0; k < rand(1, 3); k++) {
        const [description, basePrice] = pick(SERVICES);
        items.push({
          description,
          quantity: rand(1, 2),
          price: Math.round((basePrice * growth) / 100) * 100,
        });
      }

      // Decide the story of this invoice
      let status = "PAID";
      const roll = Math.random();
      if (monthsAgo === 0) {
        status = roll < 0.4 ? "PAID" : roll < 0.75 ? "SENT" : "DRAFT";
      } else if (monthsAgo <= 2) {
        status = roll < 0.7 ? "PAID" : roll < 0.9 ? "OVERDUE" : "SENT";
      } else {
        status = roll < 0.92 ? "PAID" : "OVERDUE";
      }

      let issueDate;
      let paidAt = null;

      if (status === "PAID") {
        paidAt = dateInMonth(monthsAgo);
        issueDate = new Date(paidAt.getTime() - rand(3, 10) * DAY);
      } else {
        issueDate = dateInMonth(monthsAgo);
      }

      const dueDate = new Date(issueDate.getTime() + 15 * DAY);

      // An OVERDUE invoice needs a due date that is already in the past
      if (status === "OVERDUE" && dueDate > new Date()) {
        status = "SENT";
      }

      await prisma.invoice.create({
        data: {
          invoiceNumber: await generateInvoiceNumber(prisma),
          clientId: pick(clients).id,
          status,
          total: calculateTotal(items),
          issueDate,
          dueDate,
          paidAt,
          items: { create: items },
        },
      });
      created++;
    }
  }

  // 3. Activity history for the heatmap and the recent activity list
  const actions = [
    ["CREATE", "Client"],
    ["UPDATE", "Client"],
    ["CREATE", "Invoice"],
    ["STATUS_CHANGE", "Invoice"],
    ["SEND_INVOICE", "Invoice"],
    ["RESEND_EMAIL", "EmailLog"],
  ];

  for (let i = 0; i < 150; i++) {
    const [action, entity] = pick(actions);
    await prisma.auditLog.create({
      data: {
        userId: admin.id,
        action,
        entity,
        entityId: rand(1, 20),
        createdAt: new Date(Date.now() - rand(0, 89) * DAY - rand(0, 20) * 3600000),
      },
    });
  }

  console.log(`Seed done: ${CLIENTS.length} clients, ${created} invoices, 150 activity rows.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => process.exit(0));