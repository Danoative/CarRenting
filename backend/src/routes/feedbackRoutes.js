const express = require("express");
const { requireSession } = require("../middleware/requireSession");
const { requireRole } = require("../middleware/requireRole");
const {
  createFeedback,
  listMyFeedback,
  listStaffFeedback,
  addCustomerFeedbackMessage,
  updateFeedbackStatus,
  addCustomerFeedbackReply,
  createStaffReport,
  listStaffReports,
  replyToStaffReport,
  updateStaffReportStatus,
} = require("../controllers/feedbackController");

const router = express.Router();

router.post("/feedback", requireSession, requireRole("USER"), createFeedback);
router.get("/feedback/me", requireSession, requireRole("USER"), listMyFeedback);
router.post("/feedback/me/:id/replies", requireSession, requireRole("USER"), addCustomerFeedbackMessage);
router.get("/staff/feedback", requireSession, requireRole("STAFF", "MANAGER", "ADMIN"), listStaffFeedback);
router.patch("/staff/feedback/:id", requireSession, requireRole("STAFF", "MANAGER", "ADMIN"), updateFeedbackStatus);
router.post("/staff/feedback/:id/replies", requireSession, requireRole("STAFF", "MANAGER", "ADMIN"), addCustomerFeedbackReply);
router.get("/staff/reports", requireSession, requireRole("STAFF", "MANAGER", "ADMIN"), listStaffReports);
router.post("/staff/reports", requireSession, requireRole("STAFF", "MANAGER", "ADMIN"), createStaffReport);
router.post("/staff/reports/:id/replies", requireSession, requireRole("MANAGER", "ADMIN"), replyToStaffReport);
router.patch("/staff/reports/:id", requireSession, requireRole("MANAGER", "ADMIN"), updateStaffReportStatus);

module.exports = router;