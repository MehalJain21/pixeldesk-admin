require("dotenv").config();
const app = require("./app");
const prisma = require("./config/prisma");
const { ensureBadges } = require("./services/gamification.service");

const PORT = process.env.PORT || 5000;

async function start() {
  try {
    await prisma.$connect();
    console.log("Database connected");

    await ensureBadges();

    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Could not start server:", error);
    process.exit(1);
  }
}

start();