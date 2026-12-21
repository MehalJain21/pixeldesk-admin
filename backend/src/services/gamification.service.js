const prisma = require("../config/prisma");

const XP_PER_LEVEL = 100;

const XP_RULES = {
  CLIENT_CREATED: { xp: 10, label: "Added a client" },
  INVOICE_CREATED: { xp: 15, label: "Created an invoice" },
  INVOICE_SENT: { xp: 20, label: "Sent an invoice" },
  INVOICE_PAID: { xp: 30, label: "Marked an invoice as paid" },
  EMAIL_FIXED: { xp: 25, label: "Fixed a failed email" },
};

const BADGES = [
  { name: "First Steps", description: "Earn your first 20 XP", icon: "🌱", xpRequired: 20 },
  { name: "Rookie", description: "Reach 100 XP", icon: "🥉", xpRequired: 100 },
  { name: "Pro", description: "Reach 300 XP", icon: "🥈", xpRequired: 300 },
  { name: "Boss", description: "Reach 700 XP", icon: "🥇", xpRequired: 700 },
  { name: "Legend", description: "Reach 1500 XP", icon: "👑", xpRequired: 1500 },
];

// 0 to 99 XP is level 1, 100 to 199 is level 2, and so on
function levelFor(xp) {
  return Math.floor(xp / XP_PER_LEVEL) + 1;
}

// Makes sure the badge list exists in the database (safe to run every start)
async function ensureBadges() {
  for (const badge of BADGES) {
    await prisma.badge.upsert({
      where: { name: badge.name },
      update: {
        description: badge.description,
        icon: badge.icon,
        xpRequired: badge.xpRequired,
      },
      create: badge,
    });
  }
}

// Gives XP to a user. It never throws, so a problem here cannot break the real action
async function awardXp(userId, reason) {
  const rule = XP_RULES[reason];
  if (!rule || !userId) return null;

  try {
    const record = await prisma.userXp.upsert({
      where: { userId },
      update: { xp: { increment: rule.xp } },
      create: { userId, xp: rule.xp, level: 1 },
    });

    const level = levelFor(record.xp);
    const leveledUp = level > levelFor(record.xp - rule.xp);

    if (record.level !== level) {
      await prisma.userXp.update({ where: { userId }, data: { level } });
    }

    // Badges the user has not got yet, but now has enough XP for
    const owned = await prisma.userBadge.findMany({
      where: { userId },
      select: { badgeId: true },
    });

    const newBadges = await prisma.badge.findMany({
      where: {
        xpRequired: { lte: record.xp },
        id: { notIn: owned.map((item) => item.badgeId) },
      },
    });

    if (newBadges.length > 0) {
      await prisma.userBadge.createMany({
        data: newBadges.map((badge) => ({ userId, badgeId: badge.id })),
        skipDuplicates: true,
      });
    }

    return {
      gained: rule.xp,
      reason: rule.label,
      xp: record.xp,
      level,
      leveledUp,
      newBadges: newBadges.map((badge) => ({ name: badge.name, icon: badge.icon })),
    };
  } catch (error) {
    console.error("Could not give XP:", error.message);
    return null;
  }
}

const RULES = Object.entries(XP_RULES).map(([reason, rule]) => ({
  reason,
  label: rule.label,
  xp: rule.xp,
}));

module.exports = { XP_PER_LEVEL, RULES, levelFor, ensureBadges, awardXp };