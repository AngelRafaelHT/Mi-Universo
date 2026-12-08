-- Esquema PostgreSQL para Neon (neon.tech) o cualquier PostgreSQL en la nube

CREATE TABLE IF NOT EXISTS sightings (
  id SERIAL PRIMARY KEY,
  observer_name VARCHAR(80) NOT NULL,
  celestial_body VARCHAR(60) NOT NULL,
  category VARCHAR(30) NOT NULL DEFAULT 'planeta'
    CHECK (category IN ('planeta', 'nebulosa', 'eclipse', 'lluvia_estrellas', 'otro')),
  location VARCHAR(100) NOT NULL,
  equipment VARCHAR(80) NOT NULL DEFAULT 'A simple vista',
  notes TEXT NOT NULL,
  likes INTEGER NOT NULL DEFAULT 0 CHECK (likes >= 0),
  observed_at DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sightings_category ON sightings (category);
CREATE INDEX IF NOT EXISTS idx_sightings_celestial_body ON sightings (celestial_body);
CREATE INDEX IF NOT EXISTS idx_sightings_likes ON sightings (likes);
CREATE INDEX IF NOT EXISTS idx_sightings_observed_at ON sightings (observed_at);

INSERT INTO sightings (observer_name, celestial_body, category, location, equipment, notes, likes, observed_at)
SELECT * FROM (VALUES
  ('Valentina Ríos', 'Saturno', 'planeta', 'Desierto de Atacama, Chile', 'Telescopio Dobsonian 8"', 'Se distinguían claramente los anillos y la división de Cassini con cielo totalmente despejado.', 18, DATE '2026-11-15'),
  ('Mateo Navarro', 'Nebulosa de Orión', 'nebulosa', 'Tenerife, España', 'Binoculares 10x50', 'Nube difusa brillante en la espada de Orión; con visión periférica se notaba el núcleo azulado.', 14, DATE '2026-11-22'),
  ('Sofía Delgado', 'Júpiter', 'planeta', 'San Pedro Mártir, México', 'Refractor 90mm', 'Las cuatro lunas galileanas alineadas perfectamente y dos bandas ecuatoriales visibles.', 11, DATE '2026-11-29'),
  ('Lucas Mendoza', 'Marte', 'planeta', 'Córdoba, Argentina', 'A simple vista', 'Brillo rojizo muy intenso hacia el este después de medianoche, imposible confundirlo con una estrella.', 7, DATE '2026-12-03')
) AS seed(observer_name, celestial_body, category, location, equipment, notes, likes, observed_at)
WHERE NOT EXISTS (SELECT 1 FROM sightings LIMIT 1);
