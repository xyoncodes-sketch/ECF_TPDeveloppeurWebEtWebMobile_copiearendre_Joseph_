-- Activity Type 2: Setup Relational Database
-- Reset tables for schema update
DROP TABLE IF EXISTS reviews;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS schedules;
DROP TABLE IF EXISTS menu_dishes;
DROP TABLE IF EXISTS dish_allergens;
DROP TABLE IF EXISTS dishes;
DROP TABLE IF EXISTS allergens;
DROP TABLE IF EXISTS menus;
DROP TABLE IF EXISTS themes;
DROP TABLE IF EXISTS diets;
DROP TABLE IF EXISTS users;

-- 1. Reference Tables
CREATE TABLE themes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL
);

CREATE TABLE diets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL
);

CREATE TABLE allergens (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL
);

CREATE TABLE dishes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    type ENUM('entrée', 'plat', 'dessert') NOT NULL
);

-- 2. Main Tables
CREATE TABLE menus (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(100) NOT NULL,
    description TEXT NOT NULL,
    price DECIMAL(10, 2) NOT NULL, -- Prix pour le nombre min de personnes
    min_people INT DEFAULT 1,
    conditions TEXT,
    stock INT DEFAULT 0,
    image_url VARCHAR(255),
    theme_id INT,
    diet_id INT,
    FOREIGN KEY (theme_id) REFERENCES themes(id),
    FOREIGN KEY (diet_id) REFERENCES diets(id)
);

-- 3. Pivot Tables
CREATE TABLE menu_dishes (
    menu_id INT,
    dish_id INT,
    PRIMARY KEY (menu_id, dish_id),
    FOREIGN KEY (menu_id) REFERENCES menus(id),
    FOREIGN KEY (dish_id) REFERENCES dishes(id)
);

CREATE TABLE dish_allergens (
    dish_id INT,
    allergen_id INT,
    PRIMARY KEY (dish_id, allergen_id),
    FOREIGN KEY (dish_id) REFERENCES dishes(id),
    FOREIGN KEY (allergen_id) REFERENCES allergens(id)
);

-- 4. Orders & Users
CREATE TABLE IF NOT EXISTS orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    customer_name VARCHAR(100) NOT NULL,
    customer_email VARCHAR(100) NOT NULL,
    menu_id INT,
    quantity INT DEFAULT 1,
    status ENUM('en attente', 'accepté', 'en préparation', 'en cours de livraison', 'livré', 'en attente du retour de matériel', 'terminée', 'annulée') DEFAULT 'en attente',
    cancellation_reason TEXT,
    contact_method VARCHAR(50),
    order_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (menu_id) REFERENCES menus(id)
);

CREATE TABLE reviews (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT,
    menu_id INT,
    rating INT,
    comment TEXT,
    is_validated BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (menu_id) REFERENCES menus(id)
);

CREATE TABLE schedules (
    id INT AUTO_INCREMENT PRIMARY KEY,
    day_of_week VARCHAR(20),
    morning_open VARCHAR(10),
    morning_close VARCHAR(10),
    afternoon_open VARCHAR(10),
    afternoon_close VARCHAR(10)
);

CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    lastname VARCHAR(100) NOT NULL,
    firstname VARCHAR(100) NOT NULL,
    gsm VARCHAR(20) NOT NULL,
    address TEXT NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('admin', 'employee', 'user') DEFAULT 'user'
);

-- Initial Data
INSERT INTO themes (name) VALUES ('Noël'), ('Pâques'), ('Évènement'), ('Classique');
INSERT INTO diets (name) VALUES ('Classique'), ('Végétarien'), ('Vegan');
INSERT INTO allergens (name) VALUES ('Gluten'), ('Lactose'), ('Arachides'), ('Oeufs');

INSERT INTO dishes (name, type) VALUES 
('Foie gras maison', 'entrée'),
('Dinde aux marrons', 'plat'),
('Bûche glacée', 'dessert'),
('Salade de chèvre chaud', 'entrée'),
('Agneau de 7 heures', 'plat'),
('Chocolats artisanaux', 'dessert'),
('Velouté de potimarron', 'entrée'),
('Risotto aux champignons', 'plat');

-- Link Allergens
INSERT INTO dish_allergens (dish_id, allergen_id) VALUES (3, 2), (3, 4), (4, 2), (8, 2);

-- Menus
INSERT INTO menus (title, description, price, min_people, conditions, stock, theme_id, diet_id, image_url) VALUES
('Féerie de Noël', 'Un repas traditionnel pour vos fêtes de fin d''année.', 45.00, 4, 'Commander 1 semaine à l''avance. Conserver au frais.', 10, 1, 1, 'https://placehold.co/600x400/c0392b/white?text=Noel'),
('Pâques Gourmand', 'Célébrez le printemps avec notre agneau confit.', 38.50, 2, 'Disponible uniquement en Avril.', 15, 2, 1, 'https://placehold.co/600x400/27ae60/white?text=Paques'),
('Déjeuner Végétarien', 'Une pause saine et équilibrée.', 22.00, 1, 'A consommer dans les 24h.', 50, 4, 2, 'https://placehold.co/600x400/f39c12/white?text=Vege');

-- Link Dishes to Menus
-- Noel: Foie gras, Dinde, Buche
INSERT INTO menu_dishes (menu_id, dish_id) VALUES (1, 1), (1, 2), (1, 3);

-- Paques: Salade, Agneau, Chocolats
INSERT INTO menu_dishes (menu_id, dish_id) VALUES (2, 4), (2, 5), (2, 6);

-- Vege: Velouté, Risotto, Chocolats
INSERT INTO menu_dishes (menu_id, dish_id) VALUES (3, 7), (3, 8), (3, 6);

-- Initial Schedules
INSERT INTO schedules (day_of_week, morning_open, morning_close, afternoon_open, afternoon_close) VALUES
('Lundi', '09:00', '13:00', '14:00', '19:00'),
('Mardi', '09:00', '13:00', '14:00', '19:00'),
('Mercredi', '09:00', '13:00', '14:00', '19:00'),
('Jeudi', '09:00', '13:00', '14:00', '19:00'),
('Vendredi', '09:00', '13:00', '14:00', '19:00'),
('Samedi', '10:00', '13:00', '14:00', '18:00'),
('Dimanche', '10:00', '13:00', NULL, NULL);

-- Employee User (Password: Employee1!)
INSERT INTO users (lastname, firstname, gsm, address, email, password_hash, role) 
VALUES ('Dupont', 'Jean', '0600000000', '1 rue du travail', 'employee@fastdev.com', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'employee');