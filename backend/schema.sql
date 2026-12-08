-- Velora car rental database starter schema for MySQL 8+
-- Store password_hash and session_token_hash, never plaintext credentials or raw session tokens.

CREATE DATABASE IF NOT EXISTS velora CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE velora;

CREATE TABLE users (
  id CHAR(12) PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  phone VARCHAR(30) NOT NULL,
  role ENUM('USER', 'ADMIN') NOT NULL DEFAULT 'USER',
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
  parking_area ENUM('A1', 'B1') NOT NULL,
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
