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

CREATE TABLE rentals (
  id CHAR(12) PRIMARY KEY,
  transaction_id CHAR(12) NOT NULL UNIQUE,
  user_id CHAR(12) NOT NULL,
  car_id CHAR(12) NOT NULL,
  driver_license_id VARCHAR(40) NOT NULL,
  driver_class ENUM('B1', 'B2') NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  phone VARCHAR(30) NOT NULL,
  email VARCHAR(190) NOT NULL,
  nationality VARCHAR(80) NOT NULL,
  address VARCHAR(255) NOT NULL,
  birth_year SMALLINT UNSIGNED NOT NULL,
  rental_start DATETIME NOT NULL,
  rental_end DATETIME NOT NULL,
  payment_method VARCHAR(50) NOT NULL,
  payment_timing ENUM('Pay in advance', 'Pay in person', 'Pay after rent') NOT NULL,
  total_amount DECIMAL(12, 0) NOT NULL,
  status ENUM('Confirmed', 'Cancelled', 'Completed') NOT NULL DEFAULT 'Confirmed',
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
  status ENUM('Paid', 'Pending', 'Refunded', 'Failed') NOT NULL DEFAULT 'Pending',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_transactions_rental FOREIGN KEY (rental_id) REFERENCES rentals(id),
  CONSTRAINT fk_transactions_user FOREIGN KEY (user_id) REFERENCES users(id),
  INDEX idx_transactions_created (created_at)
);

CREATE TABLE maintenance_reports (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  rental_id CHAR(12) NOT NULL,
  car_id CHAR(12) NOT NULL,
  staff_id CHAR(12) NOT NULL,
  issue_type ENUM('Missing parts', 'Repair needed') NOT NULL,
  notes VARCHAR(2000) NOT NULL,
  status ENUM('Needs inspection', 'In progress', 'Waiting for parts', 'Ready for fleet') NOT NULL DEFAULT 'Needs inspection',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_maintenance_rental FOREIGN KEY (rental_id) REFERENCES rentals(id),
  CONSTRAINT fk_maintenance_car FOREIGN KEY (car_id) REFERENCES cars(id),
  CONSTRAINT fk_maintenance_staff FOREIGN KEY (staff_id) REFERENCES users(id),
  INDEX idx_maintenance_status (status, created_at)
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
  ('CAR-005', 'VinFast VF 8', 'Electric SUV', '50LD-086.20', 'A1', 'AVAILABLE', 1450000, 5, 'Electric', 'Automatic')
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
        

