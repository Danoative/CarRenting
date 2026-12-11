const FEEDBACK_CATEGORIES = Object.freeze([
  "Booking support",
  "Vehicle condition",
  "Pickup or return",
  "Payment",
  "Staff service",
  "Other",
]);

const FEEDBACK_STATUSES = Object.freeze(["Open", "In progress", "Resolved"]);
const STAFF_REPORT_CATEGORIES = Object.freeze([
  "Customer issue",
  "Vehicle or equipment",
  "Scheduling",
  "Safety concern",
  "Process or policy",
  "Other",
]);

function validateMessage(message, label = "message") {
  if (typeof message !== "string" || !message.trim() || message.trim().length > 2000) {
    return { error: `Enter a ${label} in 1 to 2,000 characters.` };
  }

  return { message: message.trim() };
}

function validateFeedback(category, message) {
  if (!FEEDBACK_CATEGORIES.includes(category)) {
    return { error: "Choose a valid report category." };
  }

  const validation = validateMessage(message, "feedback message");
  if (validation.error) return validation;

  return { category, message: validation.message };
}

function validateStaffReport(category, message) {
  if (!STAFF_REPORT_CATEGORIES.includes(category)) {
    return { error: "Choose a valid internal report category." };
  }

  const validation = validateMessage(message, "report");
  if (validation.error) return validation;

  return { category, message: validation.message };
}

module.exports = {
  FEEDBACK_CATEGORIES,
  FEEDBACK_STATUSES,
  STAFF_REPORT_CATEGORIES,
  validateFeedback,
  validateMessage,
  validateStaffReport,
};