const pool = require("../db");
const {
  FEEDBACK_STATUSES,
  validateFeedback,
  validateMessage,
  validateStaffReport,
} = require("../validation/feedbackValidation");

async function attachFeedbackReplies(reports) {
  if (!reports.length) return reports;

  const reportIds = reports.map((report) => report.id);
  const placeholders = reportIds.map(() => "?").join(", ");
  const [replies] = await pool.execute(
    `SELECT r.id, r.feedback_id, r.author_id, u.full_name AS author_name,
            u.role AS author_role, r.message, r.created_at
     FROM customer_feedback_replies r JOIN users u ON u.id = r.author_id
     WHERE r.feedback_id IN (${placeholders}) ORDER BY r.created_at, r.id`,
    reportIds,
  );
  const repliesByReport = new Map(reportIds.map((id) => [String(id), []]));
  for (const reply of replies) repliesByReport.get(String(reply.feedback_id))?.push(reply);

  return reports.map((report) => ({
    ...report,
    replies: repliesByReport.get(String(report.id)) ?? [],
  }));
}

async function attachStaffReportReplies(reports) {
  if (!reports.length) return reports;

  const reportIds = reports.map((report) => report.id);
  const placeholders = reportIds.map(() => "?").join(", ");
  const [replies] = await pool.execute(
    `SELECT r.id, r.report_id, r.author_id, u.full_name AS author_name,
            u.role AS author_role, r.message, r.created_at
     FROM staff_report_replies r JOIN users u ON u.id = r.author_id
     WHERE r.report_id IN (${placeholders}) ORDER BY r.created_at, r.id`,
    reportIds,
  );
  const repliesByReport = new Map(reportIds.map((id) => [String(id), []]));
  for (const reply of replies) repliesByReport.get(String(reply.report_id))?.push(reply);

  return reports.map((report) => ({
    ...report,
    replies: repliesByReport.get(String(report.id)) ?? [],
  }));
}

async function createFeedback(request, response, next) {
  const { category, message } = request.body ?? {};
  const feedback = validateFeedback(category, message);
  if (feedback.error) {
    return response.status(422).json({ error: "INVALID_FEEDBACK", message: feedback.error });
  }

  try {
    const [result] = await pool.execute(
      "INSERT INTO customer_feedback (user_id, category, message) VALUES (?, ?, ?)",
      [request.session.id, feedback.category, feedback.message],
    );
    return response.status(201).json({
      id: result.insertId,
      category: feedback.category,
      message: feedback.message,
      status: "Open",
    });
  } catch (error) {
    return next(error);
  }
}

async function listMyFeedback(request, response, next) {
  try {
    const [rows] = await pool.execute(
      `SELECT id, category, message, status, created_at, updated_at
       FROM customer_feedback WHERE user_id = ? ORDER BY created_at DESC LIMIT 100`,
      [request.session.id],
    );
    return response.json(await attachFeedbackReplies(rows));
  } catch (error) {
    return next(error);
  }
}

async function listStaffFeedback(request, response, next) {
  try {
    const [rows] = await pool.execute(
      `SELECT f.id, f.user_id, u.full_name AS user_name, u.email AS user_email,
              f.category, f.message, f.status, f.created_at, f.updated_at
       FROM customer_feedback f JOIN users u ON u.id = f.user_id
       ORDER BY FIELD(f.status, 'Open', 'In progress', 'Resolved'), f.created_at DESC
       LIMIT 200`,
    );
    return response.json(await attachFeedbackReplies(rows));
  } catch (error) {
    return next(error);
  }
}

async function addCustomerFeedbackMessage(request, response, next) {
  const validation = validateMessage(request.body?.message, "message");
  const id = Number(request.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    return response.status(422).json({ error: "INVALID_FEEDBACK_ID", message: "Choose a valid customer report." });
  }
  if (validation.error) {
    return response.status(422).json({ error: "INVALID_FEEDBACK_REPLY", message: validation.error });
  }

  try {
    const [rows] = await pool.execute(
      "SELECT id, status FROM customer_feedback WHERE id = ? AND user_id = ? LIMIT 1",
      [id, request.session.id],
    );
    if (!rows.length) {
      return response.status(404).json({ error: "FEEDBACK_NOT_FOUND", message: "Customer report not found." });
    }
    if (rows[0].status === "Resolved") {
      return response.status(409).json({ error: "FEEDBACK_RESOLVED", message: "This report is resolved and can no longer receive replies." });
    }
    const [result] = await pool.execute(
      "INSERT INTO customer_feedback_replies (feedback_id, author_id, message) VALUES (?, ?, ?)",
      [id, request.session.id, validation.message],
    );
    await pool.execute(
      "UPDATE customer_feedback SET status = CASE WHEN status = 'Open' THEN 'In progress' ELSE status END WHERE id = ?",
      [id],
    );
    return response.status(201).json({ id: result.insertId, feedbackId: id, message: validation.message });
  } catch (error) {
    return next(error);
  }
}

async function updateFeedbackStatus(request, response, next) {
  const { status } = request.body ?? {};
  const id = Number(request.params.id);
  if (!Number.isSafeInteger(id) || id < 1 || !FEEDBACK_STATUSES.includes(status)) {
    return response.status(422).json({ error: "INVALID_FEEDBACK_STATUS", message: "Choose a valid report status." });
  }

  try {
    const [rows] = await pool.execute("SELECT id FROM customer_feedback WHERE id = ? LIMIT 1", [id]);
    if (!rows.length) {
      return response.status(404).json({ error: "FEEDBACK_NOT_FOUND", message: "Customer report not found." });
    }
    await pool.execute("UPDATE customer_feedback SET status = ? WHERE id = ?", [status, id]);
    return response.json({ id, status });
  } catch (error) {
    return next(error);
  }
}

async function addCustomerFeedbackReply(request, response, next) {
  const validation = validateMessage(request.body?.message, "reply");
  const id = Number(request.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    return response.status(422).json({ error: "INVALID_FEEDBACK_ID", message: "Choose a valid customer report." });
  }
  if (validation.error) {
    return response.status(422).json({ error: "INVALID_FEEDBACK_REPLY", message: validation.error });
  }

  try {
    const [rows] = await pool.execute("SELECT id, status FROM customer_feedback WHERE id = ? LIMIT 1", [id]);
    if (!rows.length) {
      return response.status(404).json({ error: "FEEDBACK_NOT_FOUND", message: "Customer report not found." });
    }
    if (rows[0].status === "Resolved") {
      return response.status(409).json({ error: "FEEDBACK_RESOLVED", message: "This report is resolved and can no longer receive replies." });
    }
    const [result] = await pool.execute(
      "INSERT INTO customer_feedback_replies (feedback_id, author_id, message) VALUES (?, ?, ?)",
      [id, request.session.id, validation.message],
    );
    await pool.execute(
      "UPDATE customer_feedback SET status = CASE WHEN status = 'Open' THEN 'In progress' ELSE status END WHERE id = ?",
      [id],
    );
    return response.status(201).json({ id: result.insertId, feedbackId: id, message: validation.message });
  } catch (error) {
    return next(error);
  }
}

async function createStaffReport(request, response, next) {
  const { category, message } = request.body ?? {};
  const report = validateStaffReport(category, message);
  if (report.error) {
    return response.status(422).json({ error: "INVALID_STAFF_REPORT", message: report.error });
  }

  try {
    const [result] = await pool.execute(
      "INSERT INTO staff_reports (staff_id, category, message) VALUES (?, ?, ?)",
      [request.session.id, report.category, report.message],
    );
    return response.status(201).json({
      id: result.insertId,
      category: report.category,
      message: report.message,
      status: "Open",
      replies: [],
    });
  } catch (error) {
    return next(error);
  }
}

async function listStaffReports(request, response, next) {
  const managerView = ["MANAGER", "ADMIN"].includes(request.session.role);
  try {
    const [rows] = await pool.execute(
      `SELECT r.id, r.staff_id, u.full_name AS staff_name, u.role AS staff_role,
              r.category, r.message, r.status, r.created_at, r.updated_at
       FROM staff_reports r JOIN users u ON u.id = r.staff_id
       ${managerView ? "" : "WHERE r.staff_id = ?"}
       ORDER BY FIELD(r.status, 'Open', 'In progress', 'Resolved'), r.created_at DESC
       LIMIT 200`,
      managerView ? [] : [request.session.id],
    );
    return response.json(await attachStaffReportReplies(rows));
  } catch (error) {
    return next(error);
  }
}

async function replyToStaffReport(request, response, next) {
  const validation = validateMessage(request.body?.message, "reply");
  const id = Number(request.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    return response.status(422).json({ error: "INVALID_STAFF_REPORT_ID", message: "Choose a valid internal report." });
  }
  if (validation.error) {
    return response.status(422).json({ error: "INVALID_STAFF_REPORT_REPLY", message: validation.error });
  }

  try {
    const [rows] = await pool.execute("SELECT id, status FROM staff_reports WHERE id = ? LIMIT 1", [id]);
    if (!rows.length) {
      return response.status(404).json({ error: "STAFF_REPORT_NOT_FOUND", message: "Internal report not found." });
    }
    if (rows[0].status === "Resolved") {
      return response.status(409).json({ error: "STAFF_REPORT_RESOLVED", message: "This report is resolved and can no longer receive replies." });
    }
    const [result] = await pool.execute(
      "INSERT INTO staff_report_replies (report_id, author_id, message) VALUES (?, ?, ?)",
      [id, request.session.id, validation.message],
    );
    await pool.execute(
      "UPDATE staff_reports SET status = CASE WHEN status = 'Open' THEN 'In progress' ELSE status END WHERE id = ?",
      [id],
    );
    return response.status(201).json({ id: result.insertId, reportId: id, message: validation.message });
  } catch (error) {
    return next(error);
  }
}

async function updateStaffReportStatus(request, response, next) {
  const { status } = request.body ?? {};
  const id = Number(request.params.id);
  if (!Number.isSafeInteger(id) || id < 1 || !FEEDBACK_STATUSES.includes(status)) {
    return response.status(422).json({ error: "INVALID_STAFF_REPORT_STATUS", message: "Choose a valid report status." });
  }

  try {
    const [rows] = await pool.execute("SELECT id FROM staff_reports WHERE id = ? LIMIT 1", [id]);
    if (!rows.length) {
      return response.status(404).json({ error: "STAFF_REPORT_NOT_FOUND", message: "Internal report not found." });
    }
    await pool.execute("UPDATE staff_reports SET status = ? WHERE id = ?", [status, id]);
    return response.json({ id, status });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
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
};