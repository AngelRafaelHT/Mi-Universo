-- Base de datos para el microservicio Cosmos Explorer
-- Compatible con XAMPP MySQL/MariaDB y servicios MySQL en la nube (TiDB Cloud, Aiven, Azure MySQL)

CREATE DATABASE IF NOT EXISTS cosmos_explorer
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE cosmos_explorer;

CREATE TABLE IF NOT EXISTS sightings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  observer_name VARCHAR(80) NOT NULL,
  celestial_body VARCHAR(60) NOT NULL,
  category ENUM('planeta', 'nebulosa', 'eclipse', 'lluvia_estrellas', 'otro') NOT NULL DEFAULT 'planeta',
  location VARCHAR(100) NOT NULL,
  equipment VARCHAR(80) NOT NULL DEFAULT 'A simple vista',
  notes TEXT NOT NULL,
  likes INT UNSIGNED NOT NULL DEFAULT 0,
  observed_at DATE NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_category (category),
  INDEX idx_celestial_body (celestial_body),
  INDEX idx_likes (likes),
  INDEX idx_observed_at (observed_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Datos iniciales de ejemplo (solo si la tabla está vacía)
INSERT INTO sightings (observer_name, celestial_body, category, location, equipment, notes, likes, observed_at)
SELECT * FROM (
  SELECT 'Valentina Ríos' AS observer_name, 'Saturno' AS celestial_body, 'planeta' AS category, 'Desierto de Atacama, Chile' AS location, 'Telescopio Dobsonian 8"' AS equipment, 'Se distinguían claramente los anillos y la división de Cassini con cielo totalmente despejado.' AS notes, 18 AS likes, '2026-11-15' AS observed_at
  UNION ALL
  SELECT 'Mateo Navarro', 'Nebulosa de Orión', 'nebulosa', 'Tenerife, España', 'Binoculares 10x50', 'Nube difusa brillante en la espada de Orión; con visión periférica se notaba el núcleo azulado.', 14, '2026-11-22'
  UNION ALL
  SELECT 'Sofía Delgado', 'Júpiter', 'planeta', 'San Pedro Mártir, México', 'Refractor 90mm', 'Las cuatro lunas galileanas alineadas perfectamente y dos bandas ecuatoriales visibles.', 11, '2026-11-29'
  UNION ALL
  SELECT 'Lucas Mendoza', 'Marte', 'planeta', 'Córdoba, Argentina', 'A simple vista', 'Brillo rojizo muy intenso hacia el este después de medianoche, imposible confundirlo con una estrella.', 7, '2026-12-03'
) AS seed
WHERE NOT EXISTS (SELECT 1 FROM sightings LIMIT 1);
