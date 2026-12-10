-- BuildCost schema (MySQL 8+) - dung cho Aiven (database defaultdb)
USE defaultdb;

SET FOREIGN_KEY_CHECKS = 0;
-- Bang cu tu ban truoc (neu con)
DROP TABLE IF EXISTS project_history, project_materials, material_categories;

DROP TABLE IF EXISTS estimates;
DROP TABLE IF EXISTS projects;
DROP TABLE IF EXISTS cost_guides;
DROP TABLE IF EXISTS materials;
DROP TABLE IF EXISTS unit_prices;
DROP TABLE IF EXISTS regions;
DROP TABLE IF EXISTS users;

SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('user','admin') NOT NULL DEFAULT 'user',
  currency VARCHAR(3) NOT NULL DEFAULT 'VND',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE regions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  cost_factor DECIMAL(4,2) NOT NULL DEFAULT 1.00
);

CREATE TABLE unit_prices (
  id INT AUTO_INCREMENT PRIMARY KEY,
  project_type ENUM('construction','renovation') NOT NULL,
  building_type VARCHAR(80) NOT NULL,
  finish_level ENUM('basic','standard','premium') NOT NULL,
  price_per_m2 BIGINT NOT NULL,
  UNIQUE KEY uq_price (project_type, building_type, finish_level)
);

CREATE TABLE materials (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  unit VARCHAR(30) NOT NULL,
  qty_per_m2 DECIMAL(10,3) NOT NULL,
  unit_price BIGINT NOT NULL
);

CREATE TABLE projects (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  region_id INT NOT NULL,
  name VARCHAR(150) NOT NULL,
  project_type ENUM('construction','renovation') NOT NULL,
  building_type VARCHAR(80) NOT NULL,
  finish_level ENUM('basic','standard','premium') NOT NULL,
  area DECIMAL(10,2) NOT NULL,
  floors INT NOT NULL DEFAULT 1,
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_projects_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_projects_region FOREIGN KEY (region_id) REFERENCES regions(id)
);

CREATE TABLE estimates (
  id INT AUTO_INCREMENT PRIMARY KEY,
  project_id INT NOT NULL,
  price_per_m2 BIGINT NOT NULL,
  total_min BIGINT NOT NULL,
  total_max BIGINT NOT NULL,
  breakdown JSON NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_estimates_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE TABLE cost_guides (
  id INT AUTO_INCREMENT PRIMARY KEY,
  author_id INT NOT NULL,
  title VARCHAR(200) NOT NULL,
  summary VARCHAR(300) NOT NULL,
  category VARCHAR(50) NOT NULL,
  content TEXT NOT NULL,
  image_url VARCHAR(500),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_guides_author FOREIGN KEY (author_id) REFERENCES users(id)
);