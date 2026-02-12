import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import { LandingPage } from '@/pages/public/LandingPage';
import { LoginPage } from '@/pages/public/LoginPage';
import { RegisterPage } from '@/pages/public/RegisterPage';
import { ClientDashboard } from '@/pages/client/ClientDashboard';
import { ClientSchedule } from '@/pages/client/ClientSchedule';
import { ClientAppointments } from '@/pages/client/ClientAppointments';
import { ClientProfile } from '@/pages/client/ClientProfile';
import { ClientLoyalty } from '@/pages/client/ClientLoyalty';
import { AdminDashboard } from '@/pages/admin/AdminDashboard';
import { AdminAppointments } from '@/pages/admin/AdminAppointments';
import { AdminBarbers } from '@/pages/admin/AdminBarbers';
import { AdminServices } from '@/pages/admin/AdminServices';
import { AdminClients } from '@/pages/admin/AdminClients';
import { AdminFinance } from '@/pages/admin/AdminFinance';
import { AdminCounterMode } from '@/pages/admin/AdminCounterMode';
import { AdminCashRegister } from '@/pages/admin/AdminCashRegister';
import { AdminCommissions } from '@/pages/admin/AdminCommissions';
import { AdminWaitlist } from '@/pages/admin/AdminWaitlist';
import { AdminAIConfig } from '@/pages/admin/AdminAIConfig';
import { AdminConversationsAI } from '@/pages/admin/AdminConversationsAI';
import { ClientActivation } from '@/pages/client/ClientActivation';

// Protected Route Component
function ProtectedRoute({ 
  children, 
  allowedRoles 
}: { 
  children: React.ReactNode; 
  allowedRoles?: string[];
}) {
  const { isAuthenticated, user } = useAuthStore();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && user && !allowedRoles.includes(user.role)) {
    // Redirect to appropriate dashboard based on role
    if (user.role === 'admin') {
      return <Navigate to="/admin/dashboard" replace />;
    }
    return <Navigate to="/client/dashboard" replace />;
  }

  return <>{children}</>;
}

// Public Route Component (redirects if already authenticated)
function PublicRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, user } = useAuthStore();

  if (isAuthenticated) {
    if (user?.role === 'admin') {
      return <Navigate to="/admin/dashboard" replace />;
    }
    return <Navigate to="/client/dashboard" replace />;
  }

  return <>{children}</>;
}

export function AppRoutes() {
  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/" element={<LandingPage />} />
      <Route 
        path="/login" 
        element={
          <PublicRoute>
            <LoginPage />
          </PublicRoute>
        } 
      />
      <Route 
        path="/register" 
        element={
          <PublicRoute>
            <RegisterPage />
          </PublicRoute>
        } 
      />

      {/* Client Routes */}
      <Route 
        path="/client/dashboard" 
        element={
          <ProtectedRoute allowedRoles={['client', 'admin']}>
            <ClientDashboard />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/client/schedule" 
        element={
          <ProtectedRoute allowedRoles={['client', 'admin']}>
            <ClientSchedule />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/client/appointments" 
        element={
          <ProtectedRoute allowedRoles={['client', 'admin']}>
            <ClientAppointments />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/client/profile" 
        element={
          <ProtectedRoute allowedRoles={['client', 'admin']}>
            <ClientProfile />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/client/loyalty" 
        element={
          <ProtectedRoute allowedRoles={['client', 'admin']}>
            <ClientLoyalty />
          </ProtectedRoute>
        } 
      />

      {/* Admin Routes */}
      <Route 
        path="/admin/dashboard" 
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminDashboard />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/admin/appointments" 
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminAppointments />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/admin/barbers" 
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminBarbers />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/admin/services" 
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminServices />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/admin/clients" 
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminClients />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/admin/finance" 
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminFinance />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/admin/counter" 
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminCounterMode />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/admin/cash-register" 
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminCashRegister />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/admin/commissions" 
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminCommissions />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/admin/waitlist" 
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminWaitlist />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/admin/ai-config" 
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminAIConfig />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/admin/ai-conversations" 
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminConversationsAI />
          </ProtectedRoute>
        } 
      />

      {/* Public Activation Route */}
      <Route path="/activate/:activationCode" element={<ClientActivation />} />

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
