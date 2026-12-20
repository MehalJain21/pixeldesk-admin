const prisma = require("../config/prisma");

// Saves "who did what" in the audit_logs table
async function logAudit(userId, action, entity, entityId, details) {
  try {
    await prisma.auditLog.create({
      data: { userId, action, entity, entityId, details },
    });
  } catch (error) {
    // A failed log should never break the real request
    console.error("Audit log failed:", error.message);
  }
}

module.exports = { logAudit };