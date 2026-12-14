-- Velora car rental database starter schema for MySQL 8+
-- Store password_hash and session_token_hash, never plaintext credentials or raw session tokens.

DROP DATABASE IF EXISTS velora;
CREATE DATABASE velora CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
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

CREATE TABLE customer_feedback (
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



-- Demo fleet seed data
-- Demo fleet for the Velora frontend. Run after schema.sql has created `velora`.
USE velora;

INSERT INTO cars
  (id, model, car_type, license_plate, parking_area, status, daily_rate, seats, fuel, transmission)
VALUES
  ('CAR-001', 'Toyota Corolla Cross', 'SUV', '51K-902.18', 'A1', 'AVAILABLE', 980000, 5, 'Hybrid', 'Automatic'),
  ('CAR-002', 'Mazda CX-5 Premium', 'SUV', '51H-314.06', 'A1', 'RENTED', 1200000, 5, 'Petrol', 'Automatic'),
  ('CAR-003', 'Honda City RS', 'Sedan', '30L-118.42', 'A20', 'AVAILABLE', 720000, 5, 'Petrol', 'Automatic'),
  ('CAR-004', 'Kia Carnival Signature', 'MPV', '51G-660.77', 'A20', 'MAINTENANCE', 1650000, 7, 'Diesel', 'Automatic'),
  ('CAR-005', 'VinFast VF 8', 'Electric SUV', '50LD-086.20', 'A1', 'AVAILABLE', 1450000, 5, 'Electric', 'Automatic'),
  ('CAR-006', 'Toyota Vios G', 'Sedan', '51A-126.35', 'A2', 'AVAILABLE', 650000, 5, 'Petrol', 'Automatic'),
  ('CAR-007', 'Honda Civic RS', 'Sedan', '51A-238.46', 'A3', 'AVAILABLE', 1100000, 5, 'Petrol', 'Automatic'),
  ('CAR-008', 'Hyundai Accent AT', 'Sedan', '51A-349.57', 'A4', 'AVAILABLE', 620000, 5, 'Petrol', 'Automatic'),
  ('CAR-009', 'Toyota Camry 2.5Q', 'Sedan', '51A-450.68', 'A5', 'AVAILABLE', 1550000, 5, 'Petrol', 'Automatic'),
  ('CAR-010', 'Mazda 3 Sport', 'Hatchback', '51A-561.79', 'A6', 'AVAILABLE', 850000, 5, 'Petrol', 'Automatic'),
  ('CAR-011', 'Ford Everest Titanium', 'SUV', '51A-672.80', 'A7', 'AVAILABLE', 1750000, 7, 'Diesel', 'Automatic'),
  ('CAR-012', 'Hyundai Tucson Turbo', 'SUV', '51A-783.91', 'A8', 'AVAILABLE', 1250000, 5, 'Petrol', 'Automatic'),
  ('CAR-013', 'Mitsubishi Xpander Cross', 'MPV', '51A-894.02', 'A9', 'AVAILABLE', 900000, 7, 'Petrol', 'Automatic'),
  ('CAR-014', 'Toyota Innova Cross', 'MPV', '51B-105.13', 'A10', 'AVAILABLE', 1150000, 7, 'Hybrid', 'Automatic'),
  ('CAR-015', 'Suzuki XL7 Hybrid', 'SUV', '51B-216.24', 'A11', 'AVAILABLE', 800000, 7, 'Hybrid', 'Automatic'),
  ('CAR-016', 'Honda CR-V L', 'SUV', '51B-327.35', 'A12', 'AVAILABLE', 1600000, 5, 'Petrol', 'Automatic'),
  ('CAR-017', 'VinFast VF e34', 'Electric SUV', '51B-438.46', 'A13', 'AVAILABLE', 950000, 5, 'Electric', 'Automatic'),
  ('CAR-018', 'VinFast VF 5 Plus', 'Electric SUV', '51B-549.57', 'A14', 'AVAILABLE', 750000, 5, 'Electric', 'Automatic'),
  ('CAR-019', 'Ford Ranger Wildtrak', 'Pickup', '51B-650.68', 'A15', 'AVAILABLE', 1400000, 5, 'Diesel', 'Automatic'),
  ('CAR-020', 'Mercedes-Benz C 200', 'Sedan', '51B-761.79', 'A16', 'AVAILABLE', 2200000, 5, 'Petrol', 'Automatic')
ON DUPLICATE KEY UPDATE
  model = VALUES(model),
  car_type = VALUES(car_type),
  license_plate = VALUES(license_plate),
  parking_area = VALUES(parking_area),
  status = VALUES(status),
  daily_rate = VALUES(daily_rate),
  seats = VALUES(seats),
  fuel = VALUES(fuel),
  transmission = VALUES(transmission);

SELECT id, model, status, daily_rate FROM cars ORDER BY id;
        

