import { useState, useEffect } from 'react'
import styles from './Navbar.module.css'

const links = [
  { label: 'Inicio', href: '#inicio' },
  { label: 'Planetas', href: '#planetas' },
  { label: 'Nebulosas', href: '#nebulosas' },
  { label: 'Exploración', href: '#exploración' },
  { label: 'Bitácora', href: '#bitacora' },
  { label: 'Contacto', href: '#contacto' },
]

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    window.addEventListener('scroll', onScroll)
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <nav className={`${styles.nav} ${scrolled ? styles.scrolled : ''}`}>
      <div className={styles.inner}>
        <a href="#inicio" className={styles.logo} aria-label="Cosmos Explorer - Inicio">
          <span className={styles.logoIcon}>✦</span>
          <span>Cosmos Explorer</span>
        </a>

        <ul className={`${styles.links} ${menuOpen ? styles.open : ''}`}>
          {links.map(link => (
            <li key={link.label}>
              <a
                href={link.href}
                className={styles.link}
                onClick={() => setMenuOpen(false)}
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>

        <a href="#bitacora" className={styles.cta}>
          Registrar avistamiento
        </a>

        <button
          className={styles.burger}
          onClick={() => setMenuOpen(m => !m)}
          aria-label="Menú"
          aria-expanded={menuOpen}
        >
          <span className={menuOpen ? styles.burgerOpen : ''} />
          <span className={menuOpen ? styles.burgerOpen : ''} />
          <span className={menuOpen ? styles.burgerOpen : ''} />
        </button>
      </div>
    </nav>
  )
}
