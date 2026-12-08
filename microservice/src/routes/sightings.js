import { Router } from 'express'
import {
  createSighting,
  deleteSighting,
  initDatabase,
  likeSighting,
  listSightings,
} from '../db.js'

const router = Router()

const VALID_CATEGORIES = new Set([
  'planeta',
  'nebulosa',
  'eclipse',
  'lluvia_estrellas',
  'otro',
])

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

function parsePositiveId(rawId) {
  const id = Number(rawId)
  return Number.isInteger(id) && id > 0 ? id : null
}

function validateSightingInput(body) {
  const observerName = String(body?.observer_name ?? '').trim()
  const celestialBody = String(body?.celestial_body ?? '').trim()
  const category = String(body?.category ?? 'planeta').trim()
  const location = String(body?.location ?? '').trim()
  const equipment = String(body?.equipment ?? 'A simple vista').trim() || 'A simple vista'
  const notes = String(body?.notes ?? '').trim()
  const observedAt = String(body?.observed_at ?? '').trim() || new Date().toISOString().slice(0, 10)

  if (observerName.length < 2 || observerName.length > 80) {
    return { error: 'El nombre del observador debe tener entre 2 y 80 caracteres.' }
  }
  if (celestialBody.length < 2 || celestialBody.length > 60) {
    return { error: 'El cuerpo celeste debe tener entre 2 y 60 caracteres.' }
  }
  if (!VALID_CATEGORIES.has(category)) {
    return { error: 'Categoría inválida.' }
  }
  if (location.length < 2 || location.length > 100) {
    return { error: 'La ubicación debe tener entre 2 y 100 caracteres.' }
  }
  if (equipment.length > 80) {
    return { error: 'El equipo no puede exceder 80 caracteres.' }
  }
  if (notes.length < 5 || notes.length > 1000) {
    return { error: 'Las notas deben tener entre 5 y 1000 caracteres.' }
  }
  if (!DATE_RE.test(observedAt) || Number.isNaN(Date.parse(observedAt))) {
    return { error: 'Fecha inválida (usa formato YYYY-MM-DD).' }
  }

  return {
    data: {
      observerName,
      celestialBody,
      category,
      location,
      equipment,
      notes,
      observedAt,
    },
  }
}

router.use(async (_req, _res, next) => {
  try {
    await initDatabase()
    next()
  } catch (err) {
    next(err)
  }
})

/**
 * GET /api/sightings
 * Lists sightings with optional category, search query (q), and sort (recent | likes).
 */
router.get('/', async (req, res, next) => {
  try {
    const rawCat = String(req.query.category ?? '').trim()
    const category = rawCat && rawCat !== 'todas' && VALID_CATEGORIES.has(rawCat) ? rawCat : ''
    const search = String(req.query.q ?? '').trim()
    const sort = req.query.sort === 'likes' ? 'likes' : 'recent'

    const result = await listSightings({ category, search, sort })
    res.json(result)
  } catch (err) {
    next(err)
  }
})

/**
 * POST /api/sightings
 * Registers a new cosmic observation in the active database.
 */
router.post('/', async (req, res, next) => {
  try {
    const { error, data } = validateSightingInput(req.body)
    if (error) {
      return res.status(400).json({ error })
    }

    const item = await createSighting(data)
    res.status(201).json({ item })
  } catch (err) {
    next(err)
  }
})

/**
 * PATCH /api/sightings/:id/like
 * Atomically increments the like counter for a sighting.
 */
router.patch('/:id/like', async (req, res, next) => {
  try {
    const id = parsePositiveId(req.params.id)
    if (!id) {
      return res.status(400).json({ error: 'ID inválido.' })
    }

    const item = await likeSighting(id)
    if (!item) {
      return res.status(404).json({ error: 'Avistamiento no encontrado.' })
    }

    res.json({ item })
  } catch (err) {
    next(err)
  }
})

/**
 * DELETE /api/sightings/:id
 * Deletes a sighting from the active database.
 */
router.delete('/:id', async (req, res, next) => {
  try {
    const id = parsePositiveId(req.params.id)
    if (!id) {
      return res.status(400).json({ error: 'ID inválido.' })
    }

    const deleted = await deleteSighting(id)
    if (!deleted) {
      return res.status(404).json({ error: 'Avistamiento no encontrado.' })
    }

    res.json({ deletedId: id })
  } catch (err) {
    next(err)
  }
})

export default router
