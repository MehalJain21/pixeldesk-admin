const express = require("express");
const {
  listEmailLogs,
  emailStats,
  getEmailLog,
  resendEmail,
  downloadEmail,
} = require("../controllers/email.controller");
const { authenticate, authorize } = require("../middleware/auth");

const router = express.Router();

router.use(authenticate);

// Everyone logged in can read and download
router.get("/stats", emailStats); // must stay above "/:id"
router.get("/", listEmailLogs);
router.get("/:id", getEmailLog);
router.get("/:id/download", downloadEmail);

// Admin and Manager can resend
router.post("/:id/resend", authorize("ADMIN", "MANAGER"), resendEmail);

module.exports = router;