const express = require("express");
const {
  listTrash,
  restoreItem,
  deleteForever,
} = require("../controllers/trash.controller");
const { authenticate, authorize } = require("../middleware/auth");

const router = express.Router();

router.use(authenticate);

// Admin and Manager can see and restore
router.get("/", authorize("ADMIN", "MANAGER"), listTrash);
router.post("/:type/:id/restore", authorize("ADMIN", "MANAGER"), restoreItem);

// Only Admin can erase for good
router.delete("/:type/:id", authorize("ADMIN"), deleteForever);

module.exports = router;