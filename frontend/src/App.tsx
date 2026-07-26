import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom"
import { AuthProvider, useAuth } from "@/providers/auth-provider"
import AppLayout from "@/layouts/app-layout"
import LoginPage from "@/pages/login"
import RegisterPage from "@/pages/register"
import DashboardPage from "@/pages/dashboard"
import PersonsPage from "@/pages/persons"
import VehiclesPage from "@/pages/vehicles"
import ZonesPage from "@/pages/zones"
import SpacesPage from "@/pages/spaces"
import AssignmentsPage from "@/pages/assignments"
import TicketsPage from "@/pages/tickets"
import AuditPage from "@/pages/audit"
import ProfilePage from "@/pages/profile"
import type { ReactNode } from "react"

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, loading } = useAuth()
  if (loading) return <div className="flex items-center justify-center h-screen">Cargando...</div>
  if (!isAuthenticated) return <Navigate to="/login" replace />
  return <>{children}</>
}

function PublicRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, loading } = useAuth()
  if (loading) return <div className="flex items-center justify-center h-screen">Cargando...</div>
  if (isAuthenticated) return <Navigate to="/dashboard" replace />
  return <>{children}</>
}

function RoleGuard({ allowedRoles, children }: { allowedRoles: string[]; children: ReactNode }) {
  const { roles, loading } = useAuth()
  if (loading) return <div className="flex items-center justify-center h-screen">Cargando...</div>
  const userRolesLower = roles.map((r) => r.toLowerCase())
  const hasAccess =
    userRolesLower.includes("admin") ||
    userRolesLower.includes("root") ||
    allowedRoles.some((r) => userRolesLower.includes(r.toLowerCase()))
  if (!hasAccess) return <Navigate to="/dashboard" replace />
  return <>{children}</>
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />
          <Route path="/register" element={<PublicRoute><RegisterPage /></PublicRoute>} />
          <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="personas" element={<RoleGuard allowedRoles={["admin", "root", "recaudador"]}><PersonsPage /></RoleGuard>} />
            <Route path="vehiculos" element={<RoleGuard allowedRoles={["admin", "root", "recaudador"]}><VehiclesPage /></RoleGuard>} />
            <Route path="zonas" element={<RoleGuard allowedRoles={["admin", "root"]}><ZonesPage /></RoleGuard>} />
            <Route path="espacios" element={<RoleGuard allowedRoles={["admin", "root"]}><SpacesPage /></RoleGuard>} />
            <Route path="asignaciones" element={<RoleGuard allowedRoles={["admin", "root", "recaudador"]}><AssignmentsPage /></RoleGuard>} />
            <Route path="tickets" element={<RoleGuard allowedRoles={["admin", "root", "recaudador"]}><TicketsPage /></RoleGuard>} />
            <Route path="audit" element={<RoleGuard allowedRoles={["root"]}><AuditPage /></RoleGuard>} />
            <Route path="perfil" element={<ProfilePage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
