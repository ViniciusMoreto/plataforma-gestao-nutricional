import type { ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { BrandMark } from './Brand'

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

/** Bottom-nav mobile do Space: 5 itens. */
const NUTRI_MOBILE_NAV: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: '📊', end: true },
  { to: '/alunos', label: 'Alunos', icon: '👥' },
  { to: '/avaliacoes', label: 'Avaliações', icon: '📏' },
  { to: '/comparacao', label: 'Comparação', icon: '📈' },
  { to: '/configuracoes', label: 'Conta', icon: '⚙️' },
]

const STUDENT_MOBILE_NAV: NavItem[] = [
  { to: '/aluno', label: 'Início', icon: '🏠', end: true },
  { to: '/aluno/avaliacoes', label: 'Avaliações', icon: '📏' },
  { to: '/aluno/evolucao', label: 'Evolução', icon: '📈' },
  { to: '/aluno/plano', label: 'Meu plano', icon: '🍽️' },
  { to: '/aluno/perfil', label: 'Conta', icon: '👤' },
]

const ROUTE_TITLES: Array<[RegExp, string]> = [
  [/^\/avaliacoes\/nova$/, 'Nova avaliação'],
  [/^\/avaliacoes\/[^/]+\/editar$/, 'Editar avaliação'],
  [/^\/planos\/novo$/, 'Novo plano'],
  [/^\/planos\/[^/]+\/editar$/, 'Editar plano'],
  [/^\/alunos\/[^/]+$/, 'Perfil do aluno'],
]

function titleFor(pathname: string, nav: NavItem[]): string {
  for (const [re, title] of ROUTE_TITLES) if (re.test(pathname)) return title
  const match = nav
    .filter((i) => (i.end ? pathname === i.to : pathname === i.to || pathname.startsWith(`${i.to}/`)))
    .sort((a, b) => b.to.length - a.to.length)[0]
  return match ? match.label : 'NutriGestão'
}

function initials(name: string): string {
  return name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('')
}

function Shell({ nav, mobileNav, children }: { nav: NavItem[]; mobileNav: NavItem[]; children: ReactNode }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const isNutritionist = user?.role === 'NUTRITIONIST'
  const handleLogout = () => {
    logout()
    navigate('/login')
  }
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <BrandMark />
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
            <span>{isNutritionist ? 'Nutricionista' : 'Aluno(a)'}</span>
          </div>
        </div>
      </aside>
      <div className="main">
        <header className="topbar">
          <span className="brand"><BrandMark />NutriGestão</span>
          <h1 className="topbar-title">{titleFor(location.pathname, nav)}</h1>
          <div className="btn-row">
            {isNutritionist ? <Link className="btn sm" to="/alunos">Novo aluno</Link> : null}
            <button type="button" className="btn ghost topbar-logout" onClick={handleLogout}>Sair</button>
          </div>
        </header>
        <main className="content">{children}</main>
        <nav className="mobile-nav" aria-label="Navegação móvel">
          {mobileNav.map((item) => (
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
    <Shell nav={NUTRI_NAV} mobileNav={NUTRI_MOBILE_NAV}>
      <Outlet />
    </Shell>
  )
}

export function StudentLayout() {
  return (
    <Shell nav={STUDENT_NAV} mobileNav={STUDENT_MOBILE_NAV}>
      <Outlet />
    </Shell>
  )
}
