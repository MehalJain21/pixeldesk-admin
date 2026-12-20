const express = require("express");
const {
  listClients,
  getClient,
  createClient,
  updateClient,
  deleteClient,
  exportClients,
} = require("../controllers/client.controller");
const { authenticate, authorize } = require("../middleware/auth");

const router = express.Router();

// Every client route needs login
router.use(authenticate);

// Everyone logged in can read
router.get("/", listClients);
router.get("/export", exportClients); // must stay above "/:id"
router.get("/:id", getClient);

// Admin and Manager can add and edit
router.post("/", authorize("ADMIN", "MANAGER"), createClient);
router.put("/:id", authorize("ADMIN", "MANAGER"), updateClient);

// Only Admin can delete
router.delete("/:id", authorize("ADMIN"), deleteClient);

module.exports = router;