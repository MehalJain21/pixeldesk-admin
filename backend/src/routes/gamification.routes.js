const express = require("express");
const {
  getMyProgress,
  getLeaderboard,
} = require("../controllers/gamification.controller");
const { authenticate } = require("../middleware/auth");

const router = express.Router();

router.use(authenticate);

router.get("/me", getMyProgress);
router.get("/leaderboard", getLeaderboard);

module.exports = router;