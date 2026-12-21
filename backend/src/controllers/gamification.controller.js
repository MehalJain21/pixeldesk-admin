const prisma = require("../config/prisma");
const { XP_PER_LEVEL, RULES, levelFor } = require("../services/gamification.service");

// GET /api/gamification/me
async function getMyProgress(req, res) {
  try {
    const userId = req.user.id;

    const [record, badges, earned] = await Promise.all([
      prisma.userXp.findUnique({ where: { userId } }),
      prisma.badge.findMany({ orderBy: { xpRequired: "asc" } }),
      prisma.userBadge.findMany({ where: { userId } }),
    ]);

    const xp = record ? record.xp : 0;
    const earnedAt = new Map(earned.map((item) => [item.badgeId, item.earnedAt]));

    const badgeList = badges.map((badge) => ({
      id: badge.id,
      name: badge.name,
      description: badge.description,
      icon: badge.icon,
      xpRequired: badge.xpRequired,
      earned: earnedAt.has(badge.id),
      earnedAt: earnedAt.get(badge.id) ?? null,
    }));

    res.json({
      xp,
      level: levelFor(xp),
      xpInLevel: xp % XP_PER_LEVEL,
      xpPerLevel: XP_PER_LEVEL,
      badges: badgeList,
      nextBadge: badgeList.find((badge) => !badge.earned) ?? null,
      rules: RULES,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Something went wrong" });
  }
}

// GET /api/gamification/leaderboard
async function getLeaderboard(req, res) {
  try {
    const rows = await prisma.userXp.findMany({
      orderBy: { xp: "desc" },
      take: 10,
      include: { user: { select: { id: true, name: true, role: true } } },
    });

    const data = rows.map((row, index) => ({
      rank: index + 1,
      userId: row.userId,
      name: row.user.name,
      role: row.user.role,
      xp: row.xp,
      level: levelFor(row.xp),
    }));

    res.json({ data });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Something went wrong" });
  }
}

module.exports = { getMyProgress, getLeaderboard };