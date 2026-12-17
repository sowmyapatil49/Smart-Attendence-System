import React, { useState } from 'react';
import { AuthPortal } from './components/AuthPortal';
import { LandingPage } from './components/LandingPage';
import { AdminPortal } from './components/admin/AdminPortal';
import { FacultyPortal } from './components/faculty/FacultyPortal';
import { StudentPortal } from './components/student/StudentPortal';
import { AuthProvider, useAuth } from './context/AuthContext';
import { UserRole } from './types/attendease';

const AppRouter: React.FC = () => {
  const { user, loading, pendingGoogleProfile } = useAuth();
  const [authView, setAuthView] = useState<{
    open: boolean;
    mode: 'login' | 'register';
    role: UserRole;
  }>({
    open: false,
    mode: 'login',
    role: 'STUDENT',
  });

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC]">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#0B1936] border-t-transparent" />
          <p className="mt-3 text-xs font-medium text-slate-500">Loading AttendEase...</p>
        </div>
      </div>
    );
  }

  if (pendingGoogleProfile) {
    return (
      <AuthPortal
        initialMode="login"
        initialRole="STUDENT"
        onBack={() => setAuthView({ open: false, mode: 'login', role: 'STUDENT' })}
      />
    );
  }

  if (user) {
    if (user.role === 'ADMIN') return <AdminPortal />;
    if (user.role === 'FACULTY') return <FacultyPortal />;
    return <StudentPortal />;
  }

  if (authView.open) {
    return (
      <AuthPortal
        initialMode={authView.mode}
        initialRole={authView.role}
        onBack={() => setAuthView((prev) => ({ ...prev, open: false }))}
      />
    );
  }

  return (
    <LandingPage
      onOpenAuth={(mode, role = 'STUDENT') =>
        setAuthView({ open: true, mode, role })
      }
    />
  );
};

export default function App() {
  return (
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  );
}
