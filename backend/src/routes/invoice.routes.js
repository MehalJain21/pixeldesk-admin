const express = require("express");
const {
  listInvoices,
  getInvoice,
  createInvoice,
  updateInvoice,
  updateInvoiceStatus,
  deleteInvoice,
} = require("../controllers/invoice.controller");
const { authenticate, authorize } = require("../middleware/auth");

const router = express.Router();

router.use(authenticate);

// Everyone logged in can read
router.get("/", listInvoices);
router.get("/:id", getInvoice);

// Admin and Manager can create, edit and change status
router.post("/", authorize("ADMIN", "MANAGER"), createInvoice);
router.put("/:id", authorize("ADMIN", "MANAGER"), updateInvoice);
router.patch("/:id/status", authorize("ADMIN", "MANAGER"), updateInvoiceStatus);

// Only Admin can delete
router.delete("/:id", authorize("ADMIN"), deleteInvoice);

module.exports = router;