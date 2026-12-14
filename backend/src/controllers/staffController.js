const pool = require("../db");

async function listStaffRentals(request, response, next) {
  try {
    const [rows] = await pool.execute(`SELECT r.id, r.transaction_id, r.user_id, u.full_name AS user_name,
      r.car_id, c.model AS car_model, c.license_plate, c.parking_area, r.driver_license_id,
      r.driver_class, r.full_name, r.phone, r.email, r.nationality, r.address, r.birth_year,
      r.rental_start, r.rental_end, r.payment_method, r.payment_timing, r.total_amount,
      r.status, r.pickup_confirmed_at, r.returned_confirmed_at,
      CASE
        WHEN r.payment_timing = 'Pay in advance'
         AND r.payment_method IN ('Credit Card', 'Credit Card / Debit Card', 'Mobile Banking')
        THEN 'Paid'
        ELSE t.status
      END AS payment_status
      FROM rentals r JOIN users u ON u.id = r.user_id JOIN cars c ON c.id = r.car_id
      LEFT JOIN transactions t ON t.rental_id = r.id
      WHERE NOT EXISTS (
        SELECT 1 FROM maintenance_reports mr
        WHERE mr.rental_id = r.id AND mr.status <> 'Rejected'
      )
      ORDER BY r.created_at DESC`);
    response.json(rows.map((r) => ({ id:r.id, transactionId:r.transaction_id, userId:r.user_id, userName:r.user_name,
      carId:r.car_id, carModel:r.car_model, plate:r.license_plate, parkingArea:r.parking_area,
      driverLicenseId:r.driver_license_id, driverClass:r.driver_class, fullName:r.full_name, phone:r.phone,
      email:r.email, nationality:r.nationality, address:r.address, birthYear:r.birth_year,
      start:r.rental_start, end:r.rental_end, paymentMethod:r.payment_method, paymentTiming:r.payment_timing,
      paymentStatus:r.payment_status, total:Number(r.total_amount), status:r.status,
      pickupConfirmedAt:r.pickup_confirmed_at, returnedConfirmedAt:r.returned_confirmed_at })));
  } catch (error) { next(error); }
}

async function confirmStaffPayment(request, response, next) {
  try {
    const [result] = await pool.execute(
      `UPDATE transactions t JOIN rentals r ON r.id=t.rental_id
       SET t.status='Paid'
       WHERE r.id=? AND t.status IN ('Pending','Unpaid')
         AND r.payment_timing IN ('Pay in person', 'Pay after rent')`,
      [request.params.id],
    );
    if (!result.affectedRows) return response.status(409).json({ error:"PAYMENT_NOT_CONFIRMABLE", message:"Only pending or unpaid pay-in-person or pay-after-rent transactions can be confirmed." });
    response.json({ rentalId:request.params.id, status:"Paid" });
  } catch (error) { next(error); }
}

async function updateStaffPaymentMethod(request, response, next) {
  const { method } = request.body ?? {};
  if (!["Cash", "Mobile Banking", "Credit Card"].includes(method)) return response.status(422).json({ error:"INVALID_PAYMENT_METHOD", message:"Choose Cash, Mobile Banking, or Credit Card." });
  try {
    const [result] = await pool.execute(`UPDATE transactions t JOIN rentals r ON r.id=t.rental_id SET t.payment_method=?, r.payment_method=? WHERE r.id=? AND r.payment_timing IN ('Pay in person','Pay after rent') AND t.status IN ('Pending','Unpaid')`, [method, method, request.params.id]);
    if (!result.affectedRows) return response.status(409).json({ error:"PAYMENT_METHOD_LOCKED", message:"Only pending or unpaid in-person or after-rent payments can be changed." });
    response.json({ rentalId:request.params.id, method });
  } catch (error) { next(error); }
}

async function listMaintenanceReports(request, response, next) {
  try {
    const [rows] = await pool.execute(`SELECT m.id, m.rental_id, m.car_id, c.model AS car_model,
      c.license_plate, m.staff_id, u.full_name AS staff_name, u.role AS staff_role, m.issue_type,
      m.notes, m.status, m.created_at, m.updated_at FROM maintenance_reports m
      JOIN cars c ON c.id=m.car_id JOIN users u ON u.id=m.staff_id ORDER BY m.created_at DESC`);
    response.json(rows);
  } catch (error) { next(error); }
}

async function listTechnicianReports(request, response, next) {
  try {
    const [rows] = await pool.execute(`SELECT m.id, m.rental_id, m.car_id, c.model AS car_model,
      c.license_plate, c.parking_area, m.staff_id, u.full_name AS staff_name, u.role AS staff_role,
      m.issue_type, m.notes, m.status, m.created_at, m.updated_at FROM maintenance_reports m
      JOIN cars c ON c.id=m.car_id JOIN users u ON u.id=m.staff_id
      WHERE m.status NOT IN ('Pending manager approval', 'Rejected') ORDER BY m.created_at DESC`);
    response.json(rows);
  } catch (error) { next(error); }
}

async function createMaintenanceReport(request, response, next) {
  const { rentalId, carId, issueType, notes } = request.body ?? {};
  const directTechnicianRequest = ["TECHNICIAN", "MANAGER", "ADMIN"].includes(request.session.role) && !rentalId && typeof carId === "string";
  if (!directTechnicianRequest && typeof rentalId !== "string") {
    return response.status(422).json({ error:"INVALID_REPORT", message:"Select a registered car or provide a reservation." });
  }
  if (!["Missing parts", "Repair needed", "Other", "Clean"].includes(issueType)) {
    return response.status(422).json({ error:"INVALID_REPORT", message:"Choose one of the listed issue types." });
  }
  if (typeof notes !== "string" || !notes.trim() || notes.trim().length > 2000) {
    return response.status(422).json({ error:"INVALID_REPORT", message:"Enter notes in 1 to 2,000 characters." });
  }
  try {
    let targetCarId = carId;
    if (rentalId) {
      const [rentals] = await pool.execute("SELECT id, car_id, status, pickup_confirmed_at, returned_confirmed_at FROM rentals WHERE id=?", [rentalId]);
      const rental = rentals[0];
      let returnWasConfirmed = rental && rental.status !== "Cancelled" &&
        (Boolean(rental.returned_confirmed_at) || ["Finished", "Completed"].includes(rental.status));
      // The Staff form's explicit "Confirm return and send report" action is
      // itself a return confirmation. Persist it here as a fallback if the
      // separate return request did not update the reservation first.
      if (!returnWasConfirmed && rental?.status === "Picked up" && rental.pickup_confirmed_at) {
        const [result] = await pool.execute(
          `UPDATE rentals
           SET status = 'Finished', returned_confirmed_at = COALESCE(returned_confirmed_at, UTC_TIMESTAMP())
           WHERE id = ? AND status = 'Picked up' AND pickup_confirmed_at IS NOT NULL`,
          [rentalId],
        );
        returnWasConfirmed = result.affectedRows > 0;
      }
      if (!returnWasConfirmed) return response.status(409).json({ error:"RETURN_NOT_CONFIRMED", message:"Confirm the vehicle return before sending a maintenance report." });
      targetCarId = rental.car_id;
    } else if (!directTechnicianRequest || typeof targetCarId !== "string") {
      return response.status(422).json({ error:"INVALID_REPORT", message:"Select a registered car for this repair request." });
    }
    const [cars] = await pool.execute("SELECT id FROM cars WHERE id=?", [targetCarId]);
    if (!cars.length) return response.status(404).json({ error:"CAR_NOT_FOUND", message:"Registered car not found." });
    const [result] = await pool.execute("INSERT INTO maintenance_reports (rental_id, car_id, staff_id, issue_type, notes, status) VALUES (?, ?, ?, ?, ?, 'Pending manager approval')", [rentalId || null, targetCarId, request.session.id, issueType, notes.trim()]);
    await pool.execute("UPDATE cars SET status='MAINTENANCE' WHERE id=?", [targetCarId]);
    response.status(201).json({ id:result.insertId, rentalId:rentalId || null, carId:targetCarId, issueType, notes:notes.trim(), status:"Pending manager approval" });
  } catch (error) { next(error); }
}

async function updateMaintenanceReport(request, response, next) {
  const { status } = request.body ?? {};
  const manager = request.session.role === "MANAGER";
  const admin = request.session.role === "ADMIN";
  const approvalStatuses = ["Needs inspection", "Rejected"];
  const workStatuses = ["In progress", "Waiting for parts", "Ready for fleet"];
  const allowed = manager || admin ? [...approvalStatuses, ...workStatuses] : workStatuses;
  if (!allowed.includes(status)) return response.status(422).json({ error:"INVALID_STATUS", message:"Choose an allowed approval or work status." });
  try {
    const [rows] = await pool.execute("SELECT car_id, status FROM maintenance_reports WHERE id=?", [request.params.id]);
    if (!rows.length) return response.status(404).json({ error:"REPORT_NOT_FOUND", message:"Maintenance report not found." });
    if ((manager || admin) && approvalStatuses.includes(status) && rows[0].status !== "Pending manager approval") return response.status(409).json({ error:"REPORT_ALREADY_REVIEWED", message:"Only reports awaiting approval can be approved or rejected." });
    if (workStatuses.includes(status) && !["Needs inspection", "In progress", "Waiting for parts"].includes(rows[0].status)) return response.status(409).json({ error:"REPORT_NOT_APPROVED", message:"This report has not been approved for technician work." });
    await pool.execute("UPDATE maintenance_reports SET status=? WHERE id=?", [status, request.params.id]);
    if ((manager || admin) && status === "Needs inspection") await pool.execute("UPDATE cars SET status='MAINTENANCE' WHERE id=?", [rows[0].car_id]);
    if ((manager || admin) && status === "Rejected") {
      await pool.execute("UPDATE cars SET status='AVAILABLE' WHERE id=? AND NOT EXISTS (SELECT 1 FROM maintenance_reports WHERE car_id=? AND id<>? AND status NOT IN ('Rejected', 'Ready for fleet'))", [rows[0].car_id, rows[0].car_id, request.params.id]);
    }
    if (status === "Ready for fleet") await pool.execute("UPDATE cars SET status='AVAILABLE' WHERE id=?", [rows[0].car_id]);
    response.json({ id:Number(request.params.id), status });
  } catch (error) { next(error); }
}

module.exports = { listStaffRentals, confirmStaffPayment, updateStaffPaymentMethod, listMaintenanceReports, listTechnicianReports, createMaintenanceReport, updateMaintenanceReport };
