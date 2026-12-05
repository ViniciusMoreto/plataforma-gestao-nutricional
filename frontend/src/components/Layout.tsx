import type { ReactNode } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'

interface NavItem { to: string; label: string; icon: string; end?: boolean }

const NUTRI_NAV: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: '📊', end: true },
  { to: '/alunos', label: 'Alunos', icon: '👥' },
  { to: '/avaliacoes', label: 'Avaliações', icon: '📏' },
  { to: '/comparacao', label: 'Comparação', icon: '📈' },
  { to: '/planos', label: 'Planos', icon: '🍽️' },
  { to: '/arquivos', label: 'Arquivos', icon: '📁' },
  { to: '/fotos', label: 'Fotos', icon: '📸' },
  { to: '/configuracoes', label: 'Configurações', icon: '⚙️' },
]

const STUDENT_NAV: NavItem[] = [
  { to: '/aluno', label: 'Início', icon: '🏠', end: true },
  { to: '/aluno/perfil', label: 'Meu Perfil', icon: '👤' },
  { to: '/aluno/avaliacoes', label: 'Minhas Avaliações', icon: '📏' },
  { to: '/aluno/evolucao', label: 'Minha Evolução', icon: '📈' },
  { to: '/aluno/plano', label: 'Meu Plano', icon: '🍽️' },
  { to: '/aluno/fotos', label: 'Fotos', icon: '📸' },
  { to: '/aluno/documentos', label: 'Documentos', icon: '📁' },
]

function initials(name: string): string {
  return name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('')
}

function Shell({ nav, children }: { nav: NavItem[]; children: ReactNode }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const handleLogout = () => {
    logout()
    navigate('/login')
  }
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">🥑</span>
          <span>NutriGestão<small>Gestão Nutricional</small></span>
        </div>
        <nav className="nav" aria-label="Navegação principal">
          {nav.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
              <span className="ico" aria-hidden="true">{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
          <button type="button" className="nav-link" onClick={handleLogout} style={{ background: 'none', border: 0, textAlign: 'left', width: '100%', marginTop: 8 }}>
            <span className="ico" aria-hidden="true">🚪</span>
            Sair
          </button>
        </nav>
        <div className="sidebar-user">
          <span className="avatar" aria-hidden="true">{user ? initials(user.name) : '?'}</span>
          <div className="who">
            <b>{user?.name ?? 'Usuário'}</b>
            <span>{user?.role === 'NUTRITIONIST' ? 'Nutricionista' : 'Aluno(a)'}</span>
          </div>
        </div>
      </aside>
      <div className="main">
        <header className="topbar">
          <span className="brand"><span className="brand-mark" aria-hidden="true">🥑</span>NutriGestão</span>
          <button type="button" className="btn ghost" style={{ color: '#fff' }} onClick={handleLogout}>Sair</button>
        </header>
        <main className="content">{children}</main>
        <nav className="mobile-nav" aria-label="Navegação móvel">
          {nav.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => (isActive ? 'active' : '')}>
              <span className="ico" aria-hidden="true">{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  )
}

export function NutritionistLayout() {
  return (
    <Shell nav={NUTRI_NAV}>
      <Outlet />
    </Shell>
  )
}

export function StudentLayout() {
  return (
    <Shell nav={STUDENT_NAV}>
      <Outlet />
    </Shell>
  )
}
