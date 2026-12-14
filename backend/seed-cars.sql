-- Demo fleet for Velora. Run after schema.sql has created `velora`.
USE velora;

INSERT INTO cars
  (id, model, car_type, license_plate, parking_area, status, daily_rate, seats, fuel, transmission)
VALUES
  -- Sedans
  ('CAR-003', 'Honda City RS', 'Sedan', '30L-118.42', 'A20', 'AVAILABLE', 575000, 5, 'Petrol', 'Automatic'),
  ('CAR-006', 'Toyota Vios G', 'Sedan', '51A-126.35', 'A2', 'AVAILABLE', 520000, 5, 'Petrol', 'Automatic'),
  ('CAR-007', 'Honda Civic RS', 'Sedan', '51A-238.46', 'A3', 'AVAILABLE', 850000, 5, 'Petrol', 'Automatic'),
  ('CAR-008', 'Hyundai Accent AT', 'Sedan', '51A-349.57', 'A4', 'AVAILABLE', 500000, 5, 'Petrol', 'Automatic'),
  ('CAR-009', 'Toyota Camry 2.5Q', 'Sedan', '51A-450.68', 'A5', 'AVAILABLE', 1200000, 5, 'Petrol', 'Automatic'),
  ('CAR-020', 'Mercedes-Benz C 200', 'Sedan', '51B-761.79', 'A16', 'AVAILABLE', 1750000, 5, 'Petrol', 'Automatic'),

  -- Hatchbacks
  ('CAR-010', 'Mazda 3 Sport', 'Hatchback', '51A-561.79', 'A6', 'AVAILABLE', 680000, 5, 'Petrol', 'Automatic'),

  -- SUVs
  ('CAR-001', 'Toyota Corolla Cross', 'SUV', '51K-902.18', 'A1', 'AVAILABLE', 780000, 5, 'Hybrid', 'Automatic'),
  ('CAR-002', 'Mazda CX-5 Premium', 'SUV', '51H-314.06', 'A1', 'AVAILABLE', 950000, 5, 'Petrol', 'Automatic'),
  ('CAR-011', 'Ford Everest Titanium', 'SUV', '51A-672.80', 'A7', 'AVAILABLE', 1400000, 7, 'Diesel', 'Automatic'),
  ('CAR-012', 'Hyundai Tucson Turbo', 'SUV', '51A-783.91', 'A8', 'AVAILABLE', 1000000, 5, 'Petrol', 'Automatic'),
  ('CAR-015', 'Suzuki XL7 Hybrid', 'SUV', '51B-216.24', 'A11', 'AVAILABLE', 640000, 7, 'Hybrid', 'Automatic'),
  ('CAR-016', 'Honda CR-V L', 'SUV', '51B-327.35', 'A12', 'AVAILABLE', 1280000, 5, 'Petrol', 'Automatic'),

  -- MPVs
  ('CAR-004', 'Kia Carnival Signature', 'MPV', '51G-660.77', 'A20', 'AVAILABLE', 1300000, 7, 'Diesel', 'Automatic'),
  ('CAR-013', 'Mitsubishi Xpander Cross', 'MPV', '51A-894.02', 'A9', 'AVAILABLE', 720000, 7, 'Petrol', 'Automatic'),
  ('CAR-014', 'Toyota Innova Cross', 'MPV', '51B-105.13', 'A10', 'AVAILABLE', 920000, 7, 'Hybrid', 'Automatic'),

  -- Electric SUVs
  ('CAR-005', 'VinFast VF 8', 'Electric SUV', '50LD-086.20', 'A1', 'AVAILABLE', 1100000, 5, 'Electric', 'Automatic'),
  ('CAR-017', 'VinFast VF e34', 'Electric SUV', '51B-438.46', 'A13', 'AVAILABLE', 760000, 5, 'Electric', 'Automatic'),
  ('CAR-018', 'VinFast VF 5 Plus', 'Electric SUV', '51B-549.57', 'A14', 'AVAILABLE', 600000, 5, 'Electric', 'Automatic'),

  -- Pickup
  ('CAR-019', 'Ford Ranger Wildtrak', 'Pickup', '51B-650.68', 'A15', 'AVAILABLE', 1120000, 5, 'Diesel', 'Automatic')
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

SELECT id, model, car_type, status, daily_rate
FROM cars
ORDER BY FIELD(car_type, 'Sedan', 'Hatchback', 'SUV', 'MPV', 'Electric SUV', 'Pickup'), model;
