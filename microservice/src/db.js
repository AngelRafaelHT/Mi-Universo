import mysql from 'mysql2/promise'
import pg from 'pg'

const MYSQL_CREATE_TABLE_SQL = `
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
`

const PG_CREATE_TABLE_SQL = `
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
`

const SEED_ROWS = [
  [
    'Valentina Ríos',
    'Saturno',
    'planeta',
    'Desierto de Atacama, Chile',
    'Telescopio Dobsonian 8"',
    'Se distinguían claramente los anillos y la división de Cassini con cielo totalmente despejado.',
    18,
    '2026-11-15',
  ],
  [
    'Mateo Navarro',
    'Nebulosa de Orión',
    'nebulosa',
    'Tenerife, España',
    'Binoculares 10x50',
    'Nube difusa brillante en la espada de Orión; con visión periférica se notaba el núcleo azulado.',
    14,
    '2026-11-22',
  ],
  [
    'Sofía Delgado',
    'Júpiter',
    'planeta',
    'San Pedro Mártir, México',
    'Refractor 90mm',
    'Las cuatro lunas galileanas alineadas perfectamente y dos bandas ecuatoriales visibles.',
    11,
    '2026-11-29',
  ],
  [
    'Lucas Mendoza',
    'Marte',
    'planeta',
    'Córdoba, Argentina',
    'A simple vista',
    'Brillo rojizo muy intenso hacia el este después de medianoche, imposible confundirlo con una estrella.',
    7,
    '2026-12-03',
  ],
]

const PG_SELECT_COLS = `
  id, observer_name, celestial_body, category, location, equipment,
  notes, likes, TO_CHAR(observed_at, 'YYYY-MM-DD') AS observed_at, created_at
`

const MYSQL_SELECT_COLS = `
  id, observer_name, celestial_body, category, location, equipment,
  notes, likes, observed_at, created_at
`

function isPostgresConfig() {
  const url = process.env.DATABASE_URL || ''
  return (
    process.env.DB_CLIENT === 'postgres' ||
    url.startsWith('postgres://') ||
    url.startsWith('postgresql://')
  )
}

function resolveMysqlParams() {
  const hasUrl = Boolean(process.env.DATABASE_URL)
  const useSsl = process.env.DB_SSL === 'true' || (hasUrl && process.env.DB_SSL !== 'false')
  const ssl = useSsl ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined

  if (hasUrl) {
    const parsed = new URL(process.env.DATABASE_URL)
    return {
      host: parsed.hostname,
      port: Number(parsed.port || 3306),
      user: decodeURIComponent(parsed.username),
      password: decodeURIComponent(parsed.password),
      database: parsed.pathname.replace(/^\//, '') || process.env.DB_NAME || 'cosmos_explorer',
      ssl,
    }
  }

  return {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD ?? '',
    database: process.env.DB_NAME || 'cosmos_explorer',
    ssl,
  }
}

let mysqlPool = null
let pgPool = null
let initialized = false
let initPromise = null

function getMysqlPool() {
  if (!mysqlPool) {
    mysqlPool = mysql.createPool({
      ...resolveMysqlParams(),
      waitForConnections: true,
      connectionLimit: 10,
      dateStrings: true,
    })
  }
  return mysqlPool
}

function getPgPool() {
  if (!pgPool) {
    const rawUrl = process.env.DATABASE_URL
    const useSsl = process.env.DB_SSL !== 'false'
    const parsed = rawUrl ? new URL(rawUrl) : null
    // Strip sslmode from URL so pg uses our explicit ssl config cleanly
    if (parsed) parsed.searchParams.delete('sslmode')

    pgPool = new pg.Pool({
      connectionString: parsed ? parsed.toString() : undefined,
      host: process.env.DB_HOST,
      port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      ssl: useSsl ? { rejectUnauthorized: true } : false,
      max: 10,
    })
  }
  return pgPool
}

/**
 * Returns active database engine metadata for /health.
 */
export function getDbInfo() {
  if (isPostgresConfig()) {
    const host = process.env.DATABASE_URL
      ? new URL(process.env.DATABASE_URL).hostname
      : process.env.DB_HOST || 'postgres'
    return { engine: 'postgres', mode: `neon/postgres (${host})` }
  }
  const conn = resolveMysqlParams()
  return { engine: 'mysql', mode: `${conn.host}:${conn.port}` }
}

/**
 * Ensures the target database/table and seed rows exist for MySQL or PostgreSQL.
 */
export async function initDatabase() {
  if (initialized) return
  if (initPromise) return initPromise

  initPromise = (async () => {
    if (isPostgresConfig()) {
      const pool = getPgPool()
      await pool.query(PG_CREATE_TABLE_SQL)
      const { rows } = await pool.query('SELECT COUNT(*)::int AS total FROM sightings')
      if (rows[0].total === 0) {
        for (const row of SEED_ROWS) {
          await pool.query(
            `INSERT INTO sightings
              (observer_name, celestial_body, category, location, equipment, notes, likes, observed_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
            row
          )
        }
      }
      initialized = true
      return
    }

    const conn = resolveMysqlParams()
    if (/^[a-zA-Z0-9_]+$/.test(conn.database)) {
      const bootstrapConn = await mysql.createConnection({
        host: conn.host,
        port: conn.port,
        user: conn.user,
        password: conn.password,
        ssl: conn.ssl,
      })
      try {
        await bootstrapConn.query(
          `CREATE DATABASE IF NOT EXISTS \`${conn.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
        )
      } catch (err) {
        if (err.code !== 'ER_DBACCESS_DENIED_ERROR') throw err
      } finally {
        await bootstrapConn.end()
      }
    }

    const pool = getMysqlPool()
    await pool.query(MYSQL_CREATE_TABLE_SQL)
    const [countRows] = await pool.query('SELECT COUNT(*) AS total FROM sightings')
    if (countRows[0].total === 0) {
      await pool.query(
        `INSERT INTO sightings
          (observer_name, celestial_body, category, location, equipment, notes, likes, observed_at)
         VALUES ?`,
        [SEED_ROWS]
      )
    }

    initialized = true
  })().finally(() => {
    initPromise = null
  })

  return initPromise
}

export async function pingDb() {
  await initDatabase()
  if (isPostgresConfig()) {
    await getPgPool().query('SELECT 1')
  } else {
    await getMysqlPool().query('SELECT 1')
  }
}

export async function closeDb() {
  if (mysqlPool) await mysqlPool.end()
  if (pgPool) await pgPool.end()
}

export async function listSightings({ category, search, sort }) {
  const orderClause =
    sort === 'likes'
      ? 'ORDER BY likes DESC, observed_at DESC, id DESC'
      : 'ORDER BY observed_at DESC, id DESC'

  if (isPostgresConfig()) {
    const pool = getPgPool()
    const where = []
    const params = []

    if (category) {
      params.push(category)
      where.push(`category = $${params.length}`)
    }
    if (search) {
      params.push(`%${search}%`)
      const idx = params.length
      where.push(
        `(celestial_body ILIKE $${idx} OR observer_name ILIKE $${idx} OR location ILIKE $${idx} OR notes ILIKE $${idx})`
      )
    }

    const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : ''
    const { rows: items } = await pool.query(
      `SELECT ${PG_SELECT_COLS} FROM sightings ${whereClause} ${orderClause}`,
      params
    )
    const { rows: totalRows } = await pool.query(
      'SELECT COUNT(*)::int AS total, COALESCE(SUM(likes), 0)::int AS total_likes FROM sightings'
    )
    const { rows: topRows } = await pool.query(
      'SELECT celestial_body, COUNT(*)::int AS count FROM sightings GROUP BY celestial_body ORDER BY count DESC, celestial_body ASC LIMIT 1'
    )

    return {
      items,
      stats: {
        total: totalRows[0]?.total ?? 0,
        totalLikes: totalRows[0]?.total_likes ?? 0,
        topBody: topRows[0]?.celestial_body ?? '—',
      },
    }
  }

  const pool = getMysqlPool()
  const where = []
  const params = []

  if (category) {
    where.push('category = ?')
    params.push(category)
  }
  if (search) {
    where.push('(celestial_body LIKE ? OR observer_name LIKE ? OR location LIKE ? OR notes LIKE ?)')
    const pattern = `%${search}%`
    params.push(pattern, pattern, pattern, pattern)
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : ''
  const [items] = await pool.query(
    `SELECT ${MYSQL_SELECT_COLS} FROM sightings ${whereClause} ${orderClause}`,
    params
  )
  const [[totals]] = await pool.query(
    'SELECT COUNT(*) AS total, COALESCE(SUM(likes), 0) AS totalLikes FROM sightings'
  )
  const [topRows] = await pool.query(
    'SELECT celestial_body, COUNT(*) AS count FROM sightings GROUP BY celestial_body ORDER BY count DESC, celestial_body ASC LIMIT 1'
  )

  return {
    items,
    stats: {
      total: Number(totals?.total ?? 0),
      totalLikes: Number(totals?.totalLikes ?? 0),
      topBody: topRows[0]?.celestial_body ?? '—',
    },
  }
}

export async function createSighting(data) {
  const values = [
    data.observerName,
    data.celestialBody,
    data.category,
    data.location,
    data.equipment,
    data.notes,
    data.observedAt,
  ]

  if (isPostgresConfig()) {
    const { rows } = await getPgPool().query(
      `INSERT INTO sightings
        (observer_name, celestial_body, category, location, equipment, notes, observed_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING ${PG_SELECT_COLS}`,
      values
    )
    return rows[0]
  }

  const pool = getMysqlPool()
  const [result] = await pool.query(
    `INSERT INTO sightings
      (observer_name, celestial_body, category, location, equipment, notes, observed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    values
  )
  const [rows] = await pool.query(
    `SELECT ${MYSQL_SELECT_COLS} FROM sightings WHERE id = ?`,
    [result.insertId]
  )
  return rows[0]
}

export async function likeSighting(id) {
  if (isPostgresConfig()) {
    const { rows } = await getPgPool().query(
      `UPDATE sightings SET likes = likes + 1 WHERE id = $1 RETURNING ${PG_SELECT_COLS}`,
      [id]
    )
    return rows[0] || null
  }

  const pool = getMysqlPool()
  const [result] = await pool.query('UPDATE sightings SET likes = likes + 1 WHERE id = ?', [id])
  if (result.affectedRows === 0) return null
  const [rows] = await pool.query(`SELECT ${MYSQL_SELECT_COLS} FROM sightings WHERE id = ?`, [id])
  return rows[0]
}

export async function deleteSighting(id) {
  if (isPostgresConfig()) {
    const { rowCount } = await getPgPool().query('DELETE FROM sightings WHERE id = $1', [id])
    return rowCount > 0
  }

  const [result] = await getMysqlPool().query('DELETE FROM sightings WHERE id = ?', [id])
  return result.affectedRows > 0
}
