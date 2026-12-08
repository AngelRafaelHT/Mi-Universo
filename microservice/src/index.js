import 'dotenv/config'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { closeDb, getDbInfo, initDatabase, pingDb } from './db.js'
import sightingsRouter from './routes/sightings.js'

const app = express()
const port = Number(process.env.PORT || 4000)

const allowedOrigin = process.env.CORS_ORIGIN || '*'
app.use(helmet())
app.use(
  cors({
    origin: allowedOrigin === '*' ? true : allowedOrigin.split(',').map(s => s.trim()),
  })
)
app.use(express.json({ limit: '64kb' }))

app.get('/', (_req, res) => {
  const dbInfo = getDbInfo()
  res.json({
    service: 'cosmos-sightings-microservice',
    version: '1.1.0',
    databaseEngine: dbInfo.engine,
    endpoints: ['/health', '/api/sightings'],
  })
})

app.get('/health', async (_req, res) => {
  const dbInfo = getDbInfo()
  try {
    await pingDb()
    res.json({
      status: 'ok',
      service: 'cosmos-sightings-microservice',
      database: 'connected',
      engine: dbInfo.engine,
      mode: dbInfo.mode,
    })
  } catch (err) {
    res.status(503).json({
      status: 'degraded',
      service: 'cosmos-sightings-microservice',
      database: 'disconnected',
      engine: dbInfo.engine,
      error: err.code || err.message,
    })
  }
})

app.use('/api/sightings', sightingsRouter)

app.use((err, _req, res, _next) => {
  console.error('[Microservice Error]', err)
  const isDbConnErr = [
    'ECONNREFUSED',
    'ETIMEDOUT',
    'ENOTFOUND',
    'ER_ACCESS_DENIED_ERROR',
    '28P01',
    '3D000',
  ].includes(err.code)
  res.status(isDbConnErr ? 503 : 500).json({
    error: isDbConnErr
      ? 'No se pudo conectar a la base de datos. Verifica XAMPP MySQL o tu cadena DATABASE_URL en la nube.'
      : 'Error interno en el microservicio.',
    code: err.code || 'INTERNAL_ERROR',
  })
})

const server = app.listen(port, async () => {
  const dbInfo = getDbInfo()
  console.log(`🚀 Microservicio Cosmos Explorer escuchando en http://localhost:${port} (${dbInfo.engine})`)
  try {
    await initDatabase()
    console.log(`✅ Conectado a ${dbInfo.engine} (${dbInfo.mode}) y tabla \`sightings\` verificada.`)
  } catch (err) {
    console.warn(
      `⚠️ Base de datos aún no responde (${err.code || err.message}). Se reintentará automáticamente en el primer request.`
    )
  }
})

process.on('SIGTERM', async () => {
  server.close()
  await closeDb()
  process.exit(0)
})
