-- Seed data: 25 textile products
-- Sewing Thread (7 colors) - ₹70 each
INSERT OR IGNORE INTO products (name, sku, category, subcategory, color, price, stock_quantity) VALUES
('Sewing Thread - White', 'ST-WHT-001', 'Sewing Thread', 'Thread', 'White', 70, 50),
('Sewing Thread - Royal Blue 549', 'ST-RBL549-002', 'Sewing Thread', 'Thread', 'Royal Blue-549', 70, 45),
('Sewing Thread - Red 112', 'ST-RED112-003', 'Sewing Thread', 'Thread', 'Red-112', 70, 40),
('Sewing Thread - Royal Blue', 'ST-RBL-004', 'Sewing Thread', 'Thread', 'Royal Blue', 70, 55),
('Sewing Thread - Black', 'ST-BLK-005', 'Sewing Thread', 'Thread', 'Black', 70, 60),
('Sewing Thread - D.Navy 599', 'ST-DNV599-006', 'Sewing Thread', 'Thread', 'D.Navy-599', 70, 35),
('Sewing Thread - Green 220', 'ST-GRN220-007', 'Sewing Thread', 'Thread', 'Green-220', 70, 42);

-- Embroidery Thread (5 colors) - ₹300 each
INSERT OR IGNORE INTO products (name, sku, category, subcategory, color, price, stock_quantity) VALUES
('Embroidery Thread - Black', 'ET-BLK-008', 'Embroidery Thread', 'Thread', 'Black', 300, 30),
('Embroidery Thread - Red 563', 'ET-RED563-009', 'Embroidery Thread', 'Thread', 'Red-563', 300, 25),
('Embroidery Thread - Royal Blue 693', 'ET-RBL693-010', 'Embroidery Thread', 'Thread', 'Royal Blue-693', 300, 28),
('Embroidery Thread - Yellow 521', 'ET-YLW521-011', 'Embroidery Thread', 'Thread', 'Yellow-521', 300, 20),
('Embroidery Thread - White B242', 'ET-WHTB242-012', 'Embroidery Thread', 'Thread', 'White-B242', 300, 32);

-- Derrick Material (5 colors) - ₹230 each
INSERT OR IGNORE INTO products (name, sku, category, subcategory, color, price, stock_quantity) VALUES
('Derrick Material - Green', 'DM-GRN-013', 'Derrick Material', 'Material', 'Green', 230, 18),
('Derrick Material - Royal Blue', 'DM-RBL-014', 'Derrick Material', 'Material', 'Royal Blue', 230, 22),
('Derrick Material - Red', 'DM-RED-015', 'Derrick Material', 'Material', 'Red', 230, 15),
('Derrick Material - Navy', 'DM-NVY-016', 'Derrick Material', 'Material', 'Navy', 230, 20),
('Derrick Material - Sky Blue', 'DM-SKB-017', 'Derrick Material', 'Material', 'Sky Blue', 230, 25);

-- Fleece Jacket Zips (3 colors) - ₹20 each
INSERT OR IGNORE INTO products (name, sku, category, subcategory, color, price, stock_quantity) VALUES
('Fleece Jacket Zip - Maroon', 'FZ-MRN-018', 'Fleece Jacket Zips', 'Accessories', 'Maroon', 20, 100),
('Fleece Jacket Zip - Black', 'FZ-BLK-019', 'Fleece Jacket Zips', 'Accessories', 'Black', 20, 120),
('Fleece Jacket Zip - Beige', 'FZ-BGE-020', 'Fleece Jacket Zips', 'Accessories', 'Beige', 20, 90);

-- Other items
INSERT OR IGNORE INTO products (name, sku, category, subcategory, color, price, stock_quantity) VALUES
('1 Inch Elastic', 'EL-1IN-021', 'Elastic', 'Accessories', 'White', 250, 40),
('1.5 Inches Elastic', 'EL-15IN-022', 'Elastic', 'Accessories', 'White', 300, 35),
('Twill Tape (Fleece Code)', 'TT-FC-023', 'Twill Tape', 'Accessories', 'Natural', 300, 50),
('Plastic Cord Lock', 'CL-PLS-024', 'Cord Lock', 'Accessories', 'Black', 5, 200),
('Elastic Cord / Shock Cord', 'EC-SHK-025', 'Elastic Cord', 'Accessories', 'Black', 10, 150);
