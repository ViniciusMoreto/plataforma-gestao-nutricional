import type { ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { BrandMark } from './Brand'
import { Icon, type IconName } from './Icons'

interface NavItem { to: string; label: string; icon: IconName; end?: boolean }

const NUTRI_NAV: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: 'dashboard', end: true },
  { to: '/alunos', label: 'Alunos', icon: 'users' },
  { to: '/avaliacoes', label: 'Avaliações', icon: 'ruler' },
  { to: '/comparacao', label: 'Comparação', icon: 'trend' },
  { to: '/planos', label: 'Planos', icon: 'meal' },
  { to: '/arquivos', label: 'Arquivos', icon: 'folder' },
  { to: '/fotos', label: 'Fotos', icon: 'camera' },
  { to: '/configuracoes', label: 'Configurações', icon: 'settings' },
]

const STUDENT_NAV: NavItem[] = [
  { to: '/aluno', label: 'Início', icon: 'home', end: true },
  { to: '/aluno/perfil', label: 'Meu Perfil', icon: 'user' },
  { to: '/aluno/avaliacoes', label: 'Minhas Avaliações', icon: 'ruler' },
  { to: '/aluno/evolucao', label: 'Minha Evolução', icon: 'trend' },
  { to: '/aluno/plano', label: 'Meu Plano', icon: 'meal' },
  { to: '/aluno/fotos', label: 'Fotos', icon: 'camera' },
  { to: '/aluno/documentos', label: 'Documentos', icon: 'folder' },
]

/** Bottom-nav mobile do Space: 5 itens. */
const NUTRI_MOBILE_NAV: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: 'dashboard', end: true },
  { to: '/alunos', label: 'Alunos', icon: 'users' },
  { to: '/avaliacoes', label: 'Avaliações', icon: 'ruler' },
  { to: '/comparacao', label: 'Comparação', icon: 'trend' },
  { to: '/configuracoes', label: 'Conta', icon: 'settings' },
]

const STUDENT_MOBILE_NAV: NavItem[] = [
  { to: '/aluno', label: 'Início', icon: 'home', end: true },
  { to: '/aluno/avaliacoes', label: 'Avaliações', icon: 'ruler' },
  { to: '/aluno/evolucao', label: 'Evolução', icon: 'trend' },
  { to: '/aluno/plano', label: 'Meu plano', icon: 'meal' },
  { to: '/aluno/perfil', label: 'Conta', icon: 'user' },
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
    const wasStudent = user?.role === 'STUDENT'
    logout()
    navigate(wasStudent ? '/aluno/login' : '/login')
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
              <span className="ico" aria-hidden="true"><Icon name={item.icon} /></span>
              {item.label}
            </NavLink>
          ))}
          <button type="button" className="nav-link" onClick={handleLogout} style={{ background: 'none', border: 0, textAlign: 'left', width: '100%', marginTop: 8 }}>
            <span className="ico" aria-hidden="true"><Icon name="logout" /></span>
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
            {isNutritionist ? <Link className="btn sm" to="/alunos"><Icon name="plus" size={16} /> Novo aluno</Link> : null}
            <button type="button" className="btn ghost topbar-logout" onClick={handleLogout}>Sair</button>
          </div>
        </header>
        <main className="content">{children}</main>
        <nav className="mobile-nav" aria-label="Navegação móvel">
          {mobileNav.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => (isActive ? 'active' : '')}>
              <span className="ico" aria-hidden="true"><Icon name={item.icon} /></span>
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
