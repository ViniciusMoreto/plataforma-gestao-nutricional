import type { ReactNode } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './lib/auth'
import { NutritionistLayout, StudentLayout } from './components/Layout'
import Login from './pages/Login'
import StudentLogin from './pages/StudentLogin'
import Setup from './pages/Setup'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import Dashboard from './pages/Dashboard'
import Students from './pages/Students'
import StudentProfile from './pages/StudentProfile'
import Assessments from './pages/Assessments'
import AssessmentForm from './pages/AssessmentForm'
import Comparison from './pages/Comparison'
import MealPlans from './pages/MealPlans'
import MealPlanEditor from './pages/MealPlanEditor'
import Files from './pages/Files'
import Photos from './pages/Photos'
import Settings from './pages/Settings'
import StudentHome from './pages/StudentHome'
import StudentProfilePage from './pages/StudentProfilePage'
import StudentAssessments from './pages/StudentAssessments'
import StudentEvolution from './pages/StudentEvolution'
import StudentMealPlan from './pages/StudentMealPlan'
import StudentPhotos from './pages/StudentPhotos'
import StudentFiles from './pages/StudentFiles'

function RequireAuth({ children, role }: { children: ReactNode; role?: 'NUTRITIONIST' | 'STUDENT' }) {
  const { user } = useAuth()
  const location = useLocation()
  if (!user) {
    const loginPath = location.pathname.startsWith('/aluno') ? '/aluno/login' : '/login'
    return <Navigate to={loginPath} state={{ from: location }} replace />
  }
  if (role && user.role !== role) {
    return <Navigate to={user.role === 'NUTRITIONIST' ? '/' : '/aluno'} replace />
  }
  return <>{children}</>
}

function HomeRedirect() {
  const { user } = useAuth()
  const location = useLocation()
  if (!user) {
    // Rota desconhecida: mantém o contexto do aluno quando o caminho é /aluno/*.
    return <Navigate to={location.pathname.startsWith('/aluno') ? '/aluno/login' : '/login'} replace />
  }
  return <Navigate to={user.role === 'NUTRITIONIST' ? '/' : '/aluno'} replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/aluno/login" element={<StudentLogin />} />
      <Route path="/setup" element={<Setup />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      <Route element={<RequireAuth role="NUTRITIONIST"><NutritionistLayout /></RequireAuth>}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/alunos" element={<Students />} />
        <Route path="/alunos/:id" element={<StudentProfile />} />
        <Route path="/avaliacoes" element={<Assessments />} />
        <Route path="/avaliacoes/nova" element={<AssessmentForm />} />
        <Route path="/avaliacoes/:id/editar" element={<AssessmentForm />} />
        <Route path="/comparacao" element={<Comparison />} />
        <Route path="/planos" element={<MealPlans />} />
        <Route path="/planos/novo" element={<MealPlanEditor />} />
        <Route path="/planos/:id/editar" element={<MealPlanEditor />} />
        <Route path="/arquivos" element={<Files />} />
        <Route path="/fotos" element={<Photos />} />
        <Route path="/configuracoes" element={<Settings />} />
      </Route>

      <Route element={<RequireAuth role="STUDENT"><StudentLayout /></RequireAuth>}>
        <Route path="/aluno" element={<StudentHome />} />
        <Route path="/aluno/perfil" element={<StudentProfilePage />} />
        <Route path="/aluno/avaliacoes" element={<StudentAssessments />} />
        <Route path="/aluno/evolucao" element={<StudentEvolution />} />
        <Route path="/aluno/plano" element={<StudentMealPlan />} />
        <Route path="/aluno/fotos" element={<StudentPhotos />} />
        <Route path="/aluno/documentos" element={<StudentFiles />} />
      </Route>

      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  )
}
