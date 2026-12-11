const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  validateFeedback,
  validateStaffReport,
} = require("../src/validation/feedbackValidation");

const calls = [];
const results = [];
const pool = {
  async execute(sql, parameters) {
    calls.push({ sql, parameters });
    return results.shift();
  },
};
const dbPath = require.resolve("../src/db");
const originalDbModule = require.cache[dbPath];
require.cache[dbPath] = {
  id: dbPath,
  filename: dbPath,
  loaded: true,
  exports: pool,
};
const {
  createFeedback,
  listMyFeedback,
  updateFeedbackStatus,
  updateStaffReportStatus,
  addCustomerFeedbackMessage,
  addCustomerFeedbackReply,
  createStaffReport,
  listStaffReports,
  replyToStaffReport,
} = require("../src/controllers/feedbackController");
if (originalDbModule) require.cache[dbPath] = originalDbModule;
else delete require.cache[dbPath];

function makeResponse() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test("customer feedback requires a known category and non-empty text", () => {
  assert.deepEqual(validateFeedback("Payment", "  Please check my invoice.  "), {
    category: "Payment",
    message: "Please check my invoice.",
  });
  assert.ok(validateFeedback("Unknown", "A report").error);
  assert.ok(validateFeedback("Other", "  ").error);
  assert.ok(validateFeedback("Other", "x".repeat(2001)).error);
  assert.deepEqual(validateStaffReport("Safety concern", "  Wet floor by the entrance.  "), {
    category: "Safety concern",
    message: "Wet floor by the entrance.",
  });
  assert.ok(validateStaffReport("Unknown", "An internal report").error);
});

test("feedback submission uses the authenticated customer id", async () => {
  calls.length = 0;
  results.push([{ insertId: 31 }, []]);
  const response = makeResponse();

  await createFeedback(
    {
      session: { id: "USER-0001" },
      body: { userId: "USER-OTHER", category: "Payment", message: "Check my invoice." },
    },
    response,
    (error) => { throw error; },
  );

  assert.equal(response.statusCode, 201);
  assert.equal(response.body.id, 31);
  assert.equal(response.body.status, "Open");
  assert.deepEqual(calls[0].parameters, ["USER-0001", "Payment", "Check my invoice."]);
});

test("customers can only load their own feedback history", async () => {
  calls.length = 0;
  results.push([[{ id: 31, category: "Payment", status: "Open" }], []], [[], []]);
  const response = makeResponse();

  await listMyFeedback(
    { session: { id: "USER-0002" } },
    response,
    (error) => { throw error; },
  );

  assert.match(calls[0].sql, /WHERE user_id = \?/);
  assert.deepEqual(calls[0].parameters, ["USER-0002"]);
  assert.equal(response.body[0].id, 31);
  assert.deepEqual(response.body[0].replies, []);
});

test("customers can reply to their own open feedback conversations", async () => {
  calls.length = 0;
  results.push([[{ id: 31, status: "Open" }], []], [{ insertId: 43 }, []], [{ affectedRows: 1 }, []]);
  const response = makeResponse();

  await addCustomerFeedbackMessage(
    { params: { id: "31" }, session: { id: "USER-0002", role: "USER" }, body: { message: "Could you clarify the update?" } },
    response,
    (error) => { throw error; },
  );

  assert.equal(response.statusCode, 201);
  assert.match(calls[0].sql, /WHERE id = \? AND user_id = \?/);
  assert.deepEqual(calls[0].parameters, [31, "USER-0002"]);
  assert.deepEqual(calls[1].parameters, [31, "USER-0002", "Could you clarify the update?"]);
  assert.match(calls[2].sql, /status = 'Open'/);
});

test("customers cannot reply to another customer's feedback or a resolved conversation", async () => {
  calls.length = 0;
  results.push([[], []], [[{ id: 31, status: "Resolved" }], []]);

  const otherCustomerResponse = makeResponse();
  await addCustomerFeedbackMessage(
    { params: { id: "31" }, session: { id: "USER-OTHER", role: "USER" }, body: { message: "Not mine" } },
    otherCustomerResponse,
    (error) => { throw error; },
  );
  assert.equal(otherCustomerResponse.statusCode, 404);

  const resolvedResponse = makeResponse();
  await addCustomerFeedbackMessage(
    { params: { id: "31" }, session: { id: "USER-0002", role: "USER" }, body: { message: "One more question" } },
    resolvedResponse,
    (error) => { throw error; },
  );
  assert.equal(resolvedResponse.statusCode, 409);
  assert.equal(resolvedResponse.body.error, "FEEDBACK_RESOLVED");
  assert.equal(calls.length, 2);
});

test("staff report status accepts only supported states and updates the report", async () => {
  calls.length = 0;
  const invalidResponse = makeResponse();
  await updateFeedbackStatus(
    { params: { id: "31" }, body: { status: "Deleted" } },
    invalidResponse,
    (error) => { throw error; },
  );
  assert.equal(invalidResponse.statusCode, 422);
  assert.equal(calls.length, 0);

  results.push([[{ id: 31 }], []], [{ affectedRows: 1 }, []]);
  const response = makeResponse();
  await updateFeedbackStatus(
    { params: { id: "31" }, body: { status: "Resolved" } },
    response,
    (error) => { throw error; },
  );

  assert.deepEqual(calls.map((call) => call.parameters), [[31], ["Resolved", 31]]);
  assert.deepEqual(response.body, { id: 31, status: "Resolved" });
});

test("staff replies to customer feedback as the signed-in staff member", async () => {
  calls.length = 0;
  results.push([[{ id: 31 }], []], [{ insertId: 42 }, []], [{ affectedRows: 1 }, []]);
  const response = makeResponse();

  await addCustomerFeedbackReply(
    { params: { id: "31" }, session: { id: "STAFF-0001", role: "STAFF" }, body: { message: "  We will investigate this.  " } },
    response,
    (error) => { throw error; },
  );

  assert.equal(response.statusCode, 201);
  assert.deepEqual(calls[1].parameters, [31, "STAFF-0001", "We will investigate this."]);
  assert.match(calls[2].sql, /status = 'Open'/);
});

test("resolved customer feedback does not accept additional replies", async () => {
  calls.length = 0;
  results.push([[{ id: 31, status: "Resolved" }], []]);
  const response = makeResponse();

  await addCustomerFeedbackReply(
    { params: { id: "31" }, session: { id: "STAFF-0001", role: "STAFF" }, body: { message: "Additional response" } },
    response,
    (error) => { throw error; },
  );

  assert.equal(response.statusCode, 409);
  assert.equal(response.body.error, "FEEDBACK_RESOLVED");
  assert.equal(calls.length, 1);
});

test("staff reports use the session owner and staff can only list their own reports", async () => {
  calls.length = 0;
  results.push([{ insertId: 12 }, []], [[{ id: 12, staff_id: "STAFF-0002" }], []], [[{ id: 12, report_id: 12, message: "Manager response" }], []]);
  const createResponse = makeResponse();
  await createStaffReport(
    { session: { id: "STAFF-0002", role: "STAFF" }, body: { staffId: "STAFF-OTHER", category: "Scheduling", message: "Need weekend coverage." } },
    createResponse,
    (error) => { throw error; },
  );
  assert.equal(createResponse.statusCode, 201);
  assert.deepEqual(calls[0].parameters, ["STAFF-0002", "Scheduling", "Need weekend coverage."]);

  const listResponse = makeResponse();
  await listStaffReports(
    { session: { id: "STAFF-0002", role: "STAFF" } },
    listResponse,
    (error) => { throw error; },
  );
  assert.match(calls[1].sql, /WHERE r\.staff_id = \?/);
  assert.deepEqual(calls[1].parameters, ["STAFF-0002"]);
  assert.equal(listResponse.body[0].replies[0].message, "Manager response");
});

test("manager replies are saved against an existing internal report", async () => {
  calls.length = 0;
  results.push([[{ id: 12 }], []], [{ insertId: 9 }, []], [{ affectedRows: 1 }, []]);
  const response = makeResponse();

  await replyToStaffReport(
    { params: { id: "12" }, session: { id: "MANAGER-01", role: "MANAGER" }, body: { message: "Please coordinate the shift swap." } },
    response,
    (error) => { throw error; },
  );

  assert.equal(response.statusCode, 201);
  assert.deepEqual(calls[1].parameters, [12, "MANAGER-01", "Please coordinate the shift swap."]);
  assert.match(calls[2].sql, /UPDATE staff_reports/);
});

test("resolved internal reports do not accept additional replies", async () => {
  calls.length = 0;
  results.push([[{ id: 12, status: "Resolved" }], []]);
  const response = makeResponse();

  await replyToStaffReport(
    { params: { id: "12" }, session: { id: "MANAGER-01", role: "MANAGER" }, body: { message: "Additional response" } },
    response,
    (error) => { throw error; },
  );

  assert.equal(response.statusCode, 409);
  assert.equal(response.body.error, "STAFF_REPORT_RESOLVED");
  assert.equal(calls.length, 1);
});

test("manager can resolve an internal report and invalid or missing reports are rejected", async () => {
  calls.length = 0;
  const invalidResponse = makeResponse();
  await updateStaffReportStatus(
    { params: { id: "12" }, body: { status: "Closed" } },
    invalidResponse,
    (error) => { throw error; },
  );
  assert.equal(invalidResponse.statusCode, 422);
  assert.equal(calls.length, 0);

  results.push([[{ id: 12 }], []], [{ affectedRows: 1 }, []]);
  const response = makeResponse();
  await updateStaffReportStatus(
    { params: { id: "12" }, body: { status: "Resolved" } },
    response,
    (error) => { throw error; },
  );
  assert.deepEqual(calls.map((call) => call.parameters), [[12], ["Resolved", 12]]);
  assert.deepEqual(response.body, { id: 12, status: "Resolved" });

  results.push([[], []]);
  const missingResponse = makeResponse();
  await updateStaffReportStatus(
    { params: { id: "99" }, body: { status: "Resolved" } },
    missingResponse,
    (error) => { throw error; },
  );
  assert.equal(missingResponse.statusCode, 404);
});