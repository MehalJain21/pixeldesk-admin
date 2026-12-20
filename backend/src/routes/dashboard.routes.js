const express = require("express");
const {
  getSummary,
  getRevenueMonthly,
  getInvoiceStatus,
  getTopClients,
  getRecentActivity,
  getActivityHeatmap,
} = require("../controllers/dashboard.controller");
const { authenticate } = require("../middleware/auth");

const router = express.Router();

// Every logged-in role can see the dashboard
router.use(authenticate);

router.get("/summary", getSummary);
router.get("/revenue-monthly", getRevenueMonthly);
router.get("/invoice-status", getInvoiceStatus);
router.get("/top-clients", getTopClients);
router.get("/recent-activity", getRecentActivity);
router.get("/activity-heatmap", getActivityHeatmap);

module.exports = router;