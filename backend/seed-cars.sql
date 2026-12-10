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

