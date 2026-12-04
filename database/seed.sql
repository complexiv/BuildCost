USE buildcost;

INSERT INTO regions (name, cost_factor) VALUES
('Hà Nội',1.05),('TP. Hồ Chí Minh',1.10),('Đà Nẵng',1.00),('Cần Thơ',0.95),('Tỉnh khác',0.90);

-- Đơn giá minh họa (VNĐ/m²), KHÔNG phải báo giá thị trường. Admin cập nhật trong trang Admin.
INSERT INTO unit_prices (project_type, building_type, finish_level, price_per_m2) VALUES
('construction','Nhà phố','basic',5000000),('construction','Nhà phố','standard',6500000),('construction','Nhà phố','premium',8500000),
('construction','Biệt thự','basic',6500000),('construction','Biệt thự','standard',8500000),('construction','Biệt thự','premium',11000000),
('construction','Nhà cấp 4','basic',4000000),('construction','Nhà cấp 4','standard',5000000),('construction','Nhà cấp 4','premium',6500000),
('renovation','Nhà bếp','basic',3000000),('renovation','Nhà bếp','standard',5000000),('renovation','Nhà bếp','premium',8000000),
('renovation','Phòng tắm','basic',4000000),('renovation','Phòng tắm','standard',6500000),('renovation','Phòng tắm','premium',10000000),
('renovation','Sơn lại','basic',150000),('renovation','Sơn lại','standard',250000),('renovation','Sơn lại','premium',400000),
('renovation','Sàn và lát gạch','basic',600000),('renovation','Sàn và lát gạch','standard',1000000),('renovation','Sàn và lát gạch','premium',1800000);

INSERT INTO materials (name, unit, qty_per_m2, unit_price) VALUES
('Xi măng','bao 50kg',4.500,95000),
('Thép xây dựng','kg',32.000,18000),
('Cát','m³',0.600,200000),
('Đá 1x2','m³',0.500,300000),
('Gạch ống','viên',80.000,2000);
