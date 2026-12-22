const express = require("express");
const {
  writeInvoiceEmail,
  summarizeClient,
  dashboardInsights,
} = require("../controllers/ai.controller");
const { authenticate, authorize } = require("../middleware/auth");

const router = express.Router();

// Every AI route needs login
router.use(authenticate);

router.post("/invoice-email/:invoiceId", authorize("ADMIN", "MANAGER"), writeInvoiceEmail);
router.get("/client-summary/:clientId", summarizeClient);
router.get("/insights", dashboardInsights);

module.exports = router;