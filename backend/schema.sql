-- Velora car rental database starter schema for MySQL 8+
-- Store password_hash and session_token_hash, never plaintext credentials or raw session tokens.

CREATE DATABASE IF NOT EXISTS velora CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE velora;

CREATE TABLE users (
  id CHAR(12) PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  phone VARCHAR(30) NOT NULL,
  role ENUM('USER', 'ADMIN', 'STAFF', 'TECHNICIAN', 'MANAGER') NOT NULL DEFAULT 'USER',
  password_hash VARCHAR(255) NOT NULL,
  is_disabled BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE user_id_sequence (
  sequence_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY
) AUTO_INCREMENT = 1001;

CREATE TABLE sessions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id CHAR(12) NOT NULL,
  session_token_hash CHAR(64) NOT NULL UNIQUE,
  device_fingerprint_hash CHAR(64) NULL,
  expires_at DATETIME NOT NULL,
  revoked_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_sessions_active (user_id, expires_at, revoked_at)
);

CREATE TABLE cars (
  id CHAR(12) PRIMARY KEY,
  model VARCHAR(120) NOT NULL,
  car_type VARCHAR(50) NOT NULL,
  license_plate VARCHAR(20) NOT NULL UNIQUE,
  parking_area ENUM('A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9', 'A10', 'A11', 'A12', 'A13', 'A14', 'A15', 'A16', 'A17', 'A18', 'A19', 'A20') NOT NULL,
  status ENUM('AVAILABLE', 'RENTED', 'MAINTENANCE') NOT NULL DEFAULT 'AVAILABLE',
  daily_rate DECIMAL(12, 0) NOT NULL,
  seats TINYINT UNSIGNED NOT NULL,
  fuel VARCHAR(30) NOT NULL,
  transmission VARCHAR(30) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE rental_id_sequence (
  sequence_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY
) AUTO_INCREMENT = 1;

CREATE TABLE rentals (
  id CHAR(12) PRIMARY KEY,
  transaction_id CHAR(12) NOT NULL UNIQUE,
  user_id CHAR(12) NOT NULL,
  car_id CHAR(12) NOT NULL,
  pickup_area ENUM('A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9', 'A10', 'A11', 'A12', 'A13', 'A14', 'A15', 'A16', 'A17', 'A18', 'A19', 'A20') NOT NULL,
  return_area ENUM('A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9', 'A10', 'A11', 'A12', 'A13', 'A14', 'A15', 'A16', 'A17', 'A18', 'A19', 'A20') NOT NULL,
  driver_license_id VARCHAR(40) NOT NULL,
  driver_class ENUM('B1', 'B2') NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  phone VARCHAR(30) NOT NULL,
  email VARCHAR(190) NOT NULL,
  nationality VARCHAR(80) NOT NULL,
  address VARCHAR(255) NOT NULL,
  birth_year SMALLINT UNSIGNED NOT NULL,
  -- Calendar dates stored as YYYY-MM-DD; the frontend displays DD/MM/YYYY.
  rental_start DATE NOT NULL,
  rental_end DATE NOT NULL,
  payment_method VARCHAR(50) NOT NULL,
  payment_timing ENUM('Pay in advance', 'Pay in person', 'Pay after rent') NOT NULL,
  total_amount DECIMAL(12, 0) NOT NULL,
  status ENUM('Waiting', 'Picked up', 'Finished', 'Cancelled') NOT NULL DEFAULT 'Waiting',
  pickup_confirmed_at DATETIME NULL,
  returned_confirmed_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_rentals_user FOREIGN KEY (user_id) REFERENCES users(id),
  CONSTRAINT fk_rentals_car FOREIGN KEY (car_id) REFERENCES cars(id),
  INDEX idx_rentals_window (car_id, rental_start, rental_end, status),
  INDEX idx_rentals_user (user_id, status)
);

CREATE TABLE transactions (
  id CHAR(12) PRIMARY KEY,
  rental_id CHAR(12) NOT NULL UNIQUE,
  user_id CHAR(12) NOT NULL,
  amount DECIMAL(12, 0) NOT NULL,
  payment_method VARCHAR(50) NOT NULL,
  status ENUM('Paid', 'Pending', 'Unpaid', 'Refunded', 'Failed') NOT NULL DEFAULT 'Pending',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_transactions_rental FOREIGN KEY (rental_id) REFERENCES rentals(id),
  CONSTRAINT fk_transactions_user FOREIGN KEY (user_id) REFERENCES users(id),
  INDEX idx_transactions_created (created_at)
);

CREATE TABLE maintenance_reports (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  rental_id CHAR(12) NULL,
  car_id CHAR(12) NOT NULL,
  staff_id CHAR(12) NOT NULL,
  issue_type ENUM('Missing parts', 'Repair needed', 'Other', 'Clean') NOT NULL,
  notes VARCHAR(2000) NOT NULL,
  status ENUM('Pending manager approval', 'Needs inspection', 'In progress', 'Waiting for parts', 'Ready for fleet', 'Rejected') NOT NULL DEFAULT 'Pending manager approval',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_maintenance_rental FOREIGN KEY (rental_id) REFERENCES rentals(id),
  CONSTRAINT fk_maintenance_car FOREIGN KEY (car_id) REFERENCES cars(id),
  CONSTRAINT fk_maintenance_staff FOREIGN KEY (staff_id) REFERENCES users(id),
  INDEX idx_maintenance_status (status, created_at)
);

CREATE TABLE IF NOT EXISTS customer_feedback (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id CHAR(12) NOT NULL,
  category ENUM('Booking support', 'Vehicle condition', 'Pickup or return', 'Payment', 'Staff service', 'Other') NOT NULL,
  message VARCHAR(2000) NOT NULL,
  status ENUM('Open', 'In progress', 'Resolved') NOT NULL DEFAULT 'Open',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_customer_feedback_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_customer_feedback_user (user_id, created_at),
  INDEX idx_customer_feedback_status (status, created_at)
);

CREATE TABLE customer_feedback_replies (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  feedback_id BIGINT UNSIGNED NOT NULL,
  author_id CHAR(12) NOT NULL,
  message VARCHAR(2000) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_feedback_replies_feedback FOREIGN KEY (feedback_id) REFERENCES customer_feedback(id) ON DELETE CASCADE,
  CONSTRAINT fk_feedback_replies_author FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_feedback_replies_conversation (feedback_id, created_at)
);

CREATE TABLE staff_reports (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  staff_id CHAR(12) NOT NULL,
  category ENUM('Customer issue', 'Vehicle or equipment', 'Scheduling', 'Safety concern', 'Process or policy', 'Other') NOT NULL,
  message VARCHAR(2000) NOT NULL,
  status ENUM('Open', 'In progress', 'Resolved') NOT NULL DEFAULT 'Open',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_staff_reports_author FOREIGN KEY (staff_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_staff_reports_status (status, created_at),
  INDEX idx_staff_reports_author (staff_id, created_at)
);

CREATE TABLE staff_report_replies (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  report_id BIGINT UNSIGNED NOT NULL,
  author_id CHAR(12) NOT NULL,
  message VARCHAR(2000) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_staff_report_replies_report FOREIGN KEY (report_id) REFERENCES staff_reports(id) ON DELETE CASCADE,
  CONSTRAINT fk_staff_report_replies_author FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_staff_report_replies_conversation (report_id, created_at)
);

