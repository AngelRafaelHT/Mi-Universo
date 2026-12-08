import { useState, useEffect, useCallback } from 'react'
import styles from './SightingsLog.module.css'

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')

const CATEGORIES = [
  { id: 'todas', label: 'Todas', icon: '✦' },
  { id: 'planeta', label: 'Planetas', icon: '🪐' },
  { id: 'nebulosa', label: 'Nebulosas', icon: '🌌' },
  { id: 'eclipse', label: 'Eclipses', icon: '🌑' },
  { id: 'lluvia_estrellas', label: 'Lluvia de estrellas', icon: '🌠' },
  { id: 'otro', label: 'Otros', icon: '✨' },
]

const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map(c => [c.id, c]))

const SUGGESTED_BODIES = [
  'Saturno',
  'Júpiter',
  'Marte',
  'Venus',
  'Mercurio',
  'Urano',
  'Neptuno',
  'Luna',
  'Nebulosa de Orión',
  'Nebulosa del Cangrejo',
  'Nebulosa del Águila',
  'Nebulosa del Anillo',
  'Vía Láctea',
  'Perseidas',
]

const EQUIPMENT_OPTIONS = [
  'A simple vista',
  'Binoculares 10x50',
  'Refractor 90mm',
  'Telescopio Dobsonian 8"',
  'Cámara / Astrofotografía',
]

const todayStr = () => new Date().toISOString().slice(0, 10)

const INITIAL_FORM = {
  observer_name: '',
  celestial_body: 'Saturno',
  category: 'planeta',
  location: '',
  equipment: 'A simple vista',
  observed_at: todayStr(),
  notes: '',
}

export default function SightingsLog() {
  const [items, setItems] = useState([])
  const [stats, setStats] = useState({ total: 0, totalLikes: 0, topBody: '—' })
  const [health, setHealth] = useState({ status: 'checking', mode: '' })
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [feedback, setFeedback] = useState('')

  const [categoryFilter, setCategoryFilter] = useState('todas')
  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState('recent')
  const [form, setForm] = useState(INITIAL_FORM)
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)

  const checkHealth = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/health`)
      const data = await res.json()
      if (res.ok && data.database === 'connected') {
        setHealth({
          status: 'connected',
          mode: data.mode || 'db',
          engine: data.engine === 'postgres' ? 'PostgreSQL' : 'MySQL',
        })
      } else {
        setHealth({ status: 'disconnected', mode: data.error || 'BD desconectada', engine: 'BD' })
      }
    } catch {
      setHealth({ status: 'offline', mode: 'Microservicio apagado' })
    }
  }, [])

  const fetchSightings = useCallback(async () => {
    setLoading(true)
    setErrorMsg('')
    try {
      const params = new URLSearchParams()
      if (categoryFilter !== 'todas') params.set('category', categoryFilter)
      if (searchQuery.trim()) params.set('q', searchQuery.trim())
      params.set('sort', sortBy)

      const res = await fetch(`${API_BASE}/api/sightings?${params.toString()}`)
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'No se pudieron cargar los avistamientos.')
      }
      setItems(data.items || [])
      if (data.stats) setStats(data.stats)
    } catch (err) {
      setErrorMsg(
        err.message === 'Failed to fetch'
          ? 'No se pudo conectar con el microservicio. Asegúrate de iniciar MySQL en XAMPP y el servidor en microservice/.'
          : err.message
      )
    } finally {
      setLoading(false)
    }
  }, [categoryFilter, searchQuery, sortBy])

  useEffect(() => {
    let active = true
    fetch(`${API_BASE}/health`)
      .then(async res => {
        const data = await res.json()
        if (!active) return
        if (res.ok && data.database === 'connected') {
          setHealth({
            status: 'connected',
            mode: data.mode || 'db',
            engine: data.engine === 'postgres' ? 'PostgreSQL' : 'MySQL',
          })
        } else {
          setHealth({ status: 'disconnected', mode: data.error || 'BD desconectada', engine: 'BD' })
        }
      })
      .catch(() => {
        if (active) setHealth({ status: 'offline', mode: 'Microservicio apagado' })
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchSightings()
    }, 150)
    return () => clearTimeout(timer)
  }, [fetchSightings])

  const handleFieldChange = (field, value) => {
    setForm(prev => ({ ...prev, [field]: value }))
  }

  const handleSubmit = async e => {
    e.preventDefault()
    setSubmitting(true)
    setErrorMsg('')
    setFeedback('')

    try {
      const res = await fetch(`${API_BASE}/api/sightings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'Error al guardar el avistamiento.')
      }

      setForm({ ...INITIAL_FORM, observed_at: todayStr() })
      setFeedback(`Avistamiento de "${data.item.celestial_body}" guardado en MySQL.`)
      await Promise.all([fetchSightings(), checkHealth()])
    } catch (err) {
      setErrorMsg(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleLike = async id => {
    try {
      const res = await fetch(`${API_BASE}/api/sightings/${id}/like`, {
        method: 'PATCH',
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Error al dar like.')

      setItems(prev => prev.map(item => (item.id === id ? data.item : item)))
      setStats(prev => ({ ...prev, totalLikes: prev.totalLikes + 1 }))
    } catch (err) {
      setErrorMsg(err.message)
    }
  }

  const handleDelete = async id => {
    try {
      const res = await fetch(`${API_BASE}/api/sightings/${id}`, {
        method: 'DELETE',
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'No se pudo eliminar.')

      setConfirmDeleteId(null)
      await fetchSightings()
    } catch (err) {
      setErrorMsg(err.message)
    }
  }

  const retryConnection = async () => {
    await Promise.all([checkHealth(), fetchSightings()])
  }

  return (
    <section id="bitacora" className={styles.section}>
      <div className={styles.container}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionTag}>Microservicio + Base de Datos Real</span>
          <h2 className={styles.sectionTitle}>Bitácora de Avistamientos Cósmicos</h2>
          <p className={styles.sectionDesc}>
            Registra lo que observaste en el cielo nocturno, filtra por cuerpo celeste y vota los mejores reportes. Todos los datos se almacenan en base de datos en tiempo real.
          </p>

          <div className={styles.statusRow}>
            <span
              className={`${styles.statusBadge} ${
                health.status === 'connected'
                  ? styles.statusOk
                  : health.status === 'checking'
                    ? styles.statusChecking
                    : styles.statusErr
              }`}
            >
              <span className={styles.statusDot} />
              {health.status === 'connected' && `${health.engine || 'BD'} conectado (${health.mode})`}
              {health.status === 'checking' && 'Verificando microservicio...'}
              {(health.status === 'disconnected' || health.status === 'offline') &&
                `Sin conexión (${health.mode})`}
            </span>

            {health.status !== 'connected' && health.status !== 'checking' && (
              <button type="button" className={styles.retryBtn} onClick={retryConnection}>
                ↻ Reintentar conexión
              </button>
            )}
          </div>
        </div>

        {/* Real-time DB Stats */}
        <div className={styles.statsBar}>
          <div className={styles.statBox}>
            <span className={styles.statVal}>{stats.total}</span>
            <span className={styles.statLabel}>Avistamientos en BD</span>
          </div>
          <div className={styles.statBox}>
            <span className={styles.statVal}>{stats.totalLikes}</span>
            <span className={styles.statLabel}>Votos totales</span>
          </div>
          <div className={styles.statBox}>
            <span className={styles.statVal}>{stats.topBody}</span>
            <span className={styles.statLabel}>Más observado</span>
          </div>
        </div>

        <div className={styles.layout}>
          {/* Form Panel */}
          <form className={styles.formCard} onSubmit={handleSubmit}>
            <h3 className={styles.formTitle}>Nuevo reporte astronómico</h3>
            <p className={styles.formSubtitle}>Se guardará directamente en la tabla <code>sightings</code>.</p>

            <div className={styles.field}>
              <label htmlFor="observer-name">Observador</label>
              <input
                id="observer-name"
                type="text"
                required
                minLength={2}
                maxLength={80}
                placeholder="Ej. Andrea Vega"
                value={form.observer_name}
                onChange={e => handleFieldChange('observer_name', e.target.value)}
              />
            </div>

            <div className={styles.row2}>
              <div className={styles.field}>
                <label htmlFor="celestial-body">Cuerpo celeste</label>
                <input
                  id="celestial-body"
                  type="text"
                  list="celestial-bodies-list"
                  required
                  minLength={2}
                  maxLength={60}
                  placeholder="Ej. Saturno"
                  value={form.celestial_body}
                  onChange={e => handleFieldChange('celestial_body', e.target.value)}
                />
                <datalist id="celestial-bodies-list">
                  {SUGGESTED_BODIES.map(body => (
                    <option key={body} value={body} />
                  ))}
                </datalist>
              </div>

              <div className={styles.field}>
                <label htmlFor="sighting-category">Categoría</label>
                <select
                  id="sighting-category"
                  value={form.category}
                  onChange={e => handleFieldChange('category', e.target.value)}
                >
                  {CATEGORIES.filter(c => c.id !== 'todas').map(c => (
                    <option key={c.id} value={c.id}>
                      {c.icon} {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className={styles.row2}>
              <div className={styles.field}>
                <label htmlFor="sighting-location">Ubicación</label>
                <input
                  id="sighting-location"
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  placeholder="Ej. Puebla, México"
                  value={form.location}
                  onChange={e => handleFieldChange('location', e.target.value)}
                />
              </div>

              <div className={styles.field}>
                <label htmlFor="sighting-date">Fecha</label>
                <input
                  id="sighting-date"
                  type="date"
                  required
                  value={form.observed_at}
                  onChange={e => handleFieldChange('observed_at', e.target.value)}
                />
              </div>
            </div>

            <div className={styles.field}>
              <label htmlFor="sighting-equipment">Equipo utilizado</label>
              <select
                id="sighting-equipment"
                value={form.equipment}
                onChange={e => handleFieldChange('equipment', e.target.value)}
              >
                {EQUIPMENT_OPTIONS.map(eq => (
                  <option key={eq} value={eq}>
                    {eq}
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.field}>
              <label htmlFor="sighting-notes">Notas de observación</label>
              <textarea
                id="sighting-notes"
                rows={3}
                required
                minLength={5}
                maxLength={1000}
                placeholder="Describe qué pudiste ver, claridad del cielo, colores o detalles..."
                value={form.notes}
                onChange={e => handleFieldChange('notes', e.target.value)}
              />
            </div>

            {feedback && <div className={styles.successMsg}>✅ {feedback}</div>}
            {errorMsg && <div className={styles.errorMsg}>⚠️ {errorMsg}</div>}

            <button type="submit" className={styles.submitBtn} disabled={submitting}>
              {submitting ? 'Guardando en BD...' : 'Publicar avistamiento →'}
            </button>
          </form>

          {/* Feed Panel */}
          <div className={styles.feedCol}>
            <div className={styles.controls}>
              <div className={styles.filterChips}>
                {CATEGORIES.map(c => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCategoryFilter(c.id)}
                    className={`${styles.chip} ${categoryFilter === c.id ? styles.chipActive : ''}`}
                  >
                    <span>{c.icon}</span>
                    <span>{c.label}</span>
                  </button>
                ))}
              </div>

              <div className={styles.searchRow}>
                <input
                  type="search"
                  placeholder="Buscar planeta, ciudad u observador..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className={styles.searchInput}
                  aria-label="Buscar avistamientos"
                />
                <select
                  value={sortBy}
                  onChange={e => setSortBy(e.target.value)}
                  className={styles.sortSelect}
                  aria-label="Ordenar avistamientos"
                >
                  <option value="recent">Más recientes</option>
                  <option value="likes">Más votados</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className={styles.emptyState}>Cargando avistamientos desde la base de datos...</div>
            ) : items.length === 0 ? (
              <div className={styles.emptyState}>
                No hay avistamientos que coincidan con tu búsqueda. ¡Sé el primero en registrar uno!
              </div>
            ) : (
              <div className={styles.list}>
                {items.map(item => {
                  const cat = CATEGORY_MAP[item.category] || CATEGORY_MAP.otro
                  return (
                    <article key={item.id} className={styles.sightingCard}>
                      <div className={styles.cardTop}>
                        <div>
                          <span className={styles.catBadge}>
                            {cat.icon} {cat.label}
                          </span>
                          <h4 className={styles.bodyName}>{item.celestial_body}</h4>
                        </div>
                        <span className={styles.dateBadge}>{item.observed_at}</span>
                      </div>

                      <p className={styles.notes}>{item.notes}</p>

                      <div className={styles.metaRow}>
                        <span>👨‍🚀 {item.observer_name}</span>
                        <span>📍 {item.location}</span>
                        <span>🔭 {item.equipment}</span>
                      </div>

                      <div className={styles.cardActions}>
                        <button
                          type="button"
                          className={styles.likeBtn}
                          onClick={() => handleLike(item.id)}
                          aria-label={`Dar me gusta al avistamiento de ${item.celestial_body}`}
                        >
                          <span>❤️</span>
                          <span>{item.likes}</span>
                        </button>

                        {confirmDeleteId === item.id ? (
                          <div className={styles.confirmGroup}>
                            <button
                              type="button"
                              className={styles.confirmYes}
                              onClick={() => handleDelete(item.id)}
                            >
                              Confirmar
                            </button>
                            <button
                              type="button"
                              className={styles.confirmNo}
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className={styles.deleteBtn}
                            onClick={() => setConfirmDeleteId(item.id)}
                            aria-label={`Eliminar avistamiento de ${item.celestial_body}`}
                          >
                            Eliminar
                          </button>
                        )}
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
