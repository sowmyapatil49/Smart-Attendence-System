import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  GraduationCap,
  KeyRound,
  Lock,
  Mail,
  Shield,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../types/attendease';
import { apiRequest } from '../utils/api';

interface AuthPortalProps {
  initialMode: 'login' | 'register';
  initialRole: UserRole;
  onBack: () => void;
}

interface PortalStatus {
  adminClaimed: boolean;
  adminPasscodeEnvActive: boolean;
  adminEmail: string;
  facultyDemoClaimed: boolean;
  facultyDemoEmail: string;
  facultyDemoName: string;
  studentDemoClaimed: boolean;
  studentDemoEmail: string;
  studentDemoName: string;
}

const DEPARTMENTS = [
  'Computer Science & Engineering',
  'Electronics & Communication',
  'Information Science & Engineering',
  'Mechanical Engineering',
];

export const AuthPortal: React.FC<AuthPortalProps> = ({
  initialMode,
  initialRole,
  onBack,
}) => {
  const {
    loginWithCredentials,
    registerStudent,
    claimPortalRole,
    signInWithGoogle,
    pendingGoogleProfile,
    completeGoogleProfile,
    cancelPendingGoogle,
  } = useAuth();

  const [role, setRole] = useState<UserRole>(initialRole);
  const [mode, setMode] = useState<'login' | 'register'>(
    initialRole === 'STUDENT' ? initialMode : 'login'
  );
  const [portalStatus, setPortalStatus] = useState<PortalStatus | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Login form state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // First-run claim password state
  const [claimPassword, setClaimPassword] = useState('');

  // Student registration fields
  const [fullName, setFullName] = useState('');
  const [usn, setUsn] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [department, setDepartment] = useState(DEPARTMENTS[0]);
  const [semester, setSemester] = useState('5');
  const [section, setSection] = useState('A');

  useEffect(() => {
    setRole(initialRole);
    setMode(initialRole === 'STUDENT' ? initialMode : 'login');
    setError(null);
  }, [initialRole, initialMode]);

  useEffect(() => {
    apiRequest<PortalStatus>('/api/auth/portal-status')
      .then((status) => {
        setPortalStatus(status);
        if (initialRole === 'FACULTY') setIdentifier(status.facultyDemoEmail);
        if (initialRole === 'ADMIN') setIdentifier(status.adminEmail);
      })
      .catch(() => {
        setPortalStatus(null);
      });
  }, [initialRole]);

  const handleRoleSwitch = (nextRole: UserRole) => {
    setRole(nextRole);
    setError(null);
    setPassword('');
    setClaimPassword('');
    if (nextRole !== 'STUDENT') {
      setMode('login');
    }
    if (portalStatus) {
      if (nextRole === 'FACULTY') setIdentifier(portalStatus.facultyDemoEmail);
      else if (nextRole === 'ADMIN') setIdentifier(portalStatus.adminEmail);
      else setIdentifier('');
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!identifier.trim() || !password) {
      setError('Please enter your email or USN and password.');
      return;
    }
    setSubmitting(true);
    try {
      await loginWithCredentials(identifier.trim(), password, role);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!/^[A-Za-z0-9]{5,20}$/.test(usn.trim())) {
      setError('USN must be 5–20 alphanumeric characters (e.g., 1MS23CS042).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(regEmail.trim())) {
      setError('Please enter a valid college email address.');
      return;
    }
    if (regPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      await registerStudent({
        fullName: fullName.trim(),
        usn: usn.trim().toUpperCase(),
        email: regEmail.trim().toLowerCase(),
        password: regPassword,
        department,
        semester: Number(semester),
        section: section.trim().toUpperCase(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClaimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (claimPassword.trim().length < 6) {
      setError('Please choose a password with at least 6 characters.');
      return;
    }
    setSubmitting(true);
    try {
      await claimPortalRole(role, claimPassword.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to set initial credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In was cancelled or failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteGoogle = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!/^[A-Za-z0-9]{5,20}$/.test(usn.trim())) {
      setError('USN must be 5–20 alphanumeric characters (e.g., 1MS23CS042).');
      return;
    }
    setSubmitting(true);
    try {
      await completeGoogleProfile({
        usn: usn.trim().toUpperCase(),
        department,
        semester: Number(semester),
        section: section.trim().toUpperCase(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save student profile.');
    } finally {
      setSubmitting(false);
    }
  };

  const showClaimBox =
    mode === 'login' &&
    portalStatus &&
    ((role === 'ADMIN' && !portalStatus.adminClaimed && !portalStatus.adminPasscodeEnvActive) ||
      (role === 'FACULTY' && !portalStatus.facultyDemoClaimed) ||
      (role === 'STUDENT' && !portalStatus.studentDemoClaimed));

  return (
    <div className="attendease-canvas min-h-screen px-4 py-8 text-[#312E81] sm:px-6 lg:py-12">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6 flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#312E81] shadow-xs hover:bg-[#EFF6FF] transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Home</span>
          </button>
          <div className="flex items-center gap-2.5 text-lg font-bold text-[#312E81]">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#4F46E5] to-[#8B5CF6] text-white shadow-sm">
              <GraduationCap className="h-4 w-4" />
            </span>
            <span>AttendEase</span>
          </div>
        </div>

        <div className="attendease-card grid grid-cols-1 overflow-hidden rounded-2xl lg:grid-cols-12">
          {/* Left Navy Gradient Context Column */}
          <div className="flex flex-col justify-between bg-gradient-to-b from-[#312E81] to-[#3730A3] p-8 text-white lg:col-span-5">
            <div>
              <p className="text-xs font-medium text-sky-300">Role-Isolated Academic Access</p>
              <h1 className="mt-3 font-display text-2xl font-bold leading-snug">
                {role === 'STUDENT'
                  ? 'Student Academic Portal'
                  : role === 'FACULTY'
                  ? 'Faculty Attendance Console'
                  : 'Administrator Records Desk'}
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                {role === 'STUDENT'
                  ? 'Track your subject-wise percentages, calculate recovery targets, submit leave requests, and monitor your attendance calendar.'
                  : role === 'FACULTY'
                  ? 'Mark daily class attendance, update records with audit accountability, review student leave applications, and publish subject notices.'
                  : 'Oversee college-wide attendance compliance, manage faculty and courses, control user roles, and export institutional reports.'}
              </p>

              <div className="mt-8 space-y-3 border-t border-white/10 pt-6 text-xs text-slate-300">
                <div className="flex items-center gap-2.5">
                  <Shield className="h-4 w-4 text-sky-300 shrink-0" />
                  <span>Students only access their own verified attendance records.</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <UserCheck className="h-4 w-4 text-sky-300 shrink-0" />
                  <span>Approved leaves never automatically grant attended credit.</span>
                </div>
              </div>
            </div>

            <div className="mt-8 rounded-xl bg-white/5 p-4 text-xs text-slate-300">
              <p className="font-semibold text-white">Demo Accounts Available</p>
              <p className="mt-1 leading-relaxed">
                Student: <span className="font-mono text-sky-200">aarav.sharma@attendease.edu</span>
              </p>
              <p className="mt-0.5 leading-relaxed">
                Faculty: <span className="font-mono text-sky-200">meera.nair@attendease.edu</span>
              </p>
              <p className="mt-0.5 leading-relaxed">
                Admin: <span className="font-mono text-sky-200">{portalStatus?.adminEmail || 'smithakrsmitha02@gmail.com'}</span>
              </p>
            </div>
          </div>

          {/* Right Form Column */}
          <div className="p-6 sm:p-10 lg:col-span-7">
            {pendingGoogleProfile ? (
              <form onSubmit={handleCompleteGoogle} className="space-y-5">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#312E81]">
                    Complete Your Student Profile
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Signed in as <span className="font-medium text-[#312E81]">{pendingGoogleProfile.email}</span>.
                    Enter your academic enrollment details to finish setting up your portal.
                  </p>
                </div>

                {error && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-[#DC5252]/30 bg-red-50 p-3 text-sm text-[#DC5252]">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">USN</label>
                    <input
                      type="text"
                      required
                      value={usn}
                      onChange={(e) => setUsn(e.target.value)}
                      placeholder="1MS23CS042"
                      className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm uppercase focus:border-[#4F46E5] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Department</label>
                    <select
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#4F46E5] focus:outline-none"
                    >
                      {DEPARTMENTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Semester</label>
                    <select
                      value={semester}
                      onChange={(e) => setSemester(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#4F46E5] focus:outline-none"
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                        <option key={sem} value={String(sem)}>
                          Semester {sem}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Section</label>
                    <select
                      value={section}
                      onChange={(e) => setSection(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#4F46E5] focus:outline-none"
                    >
                      {['A', 'B', 'C'].map((sec) => (
                        <option key={sec} value={sec}>
                          Section {sec}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-full bg-[#4F46E5] px-6 py-2.5 text-sm font-semibold text-white shadow-sm shadow-[#4F46E5]/25 hover:bg-[#4338CA] disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? 'Saving Profile...' : 'Enter Student Portal'}
                  </button>
                  <button
                    type="button"
                    onClick={cancelPendingGoogle}
                    className="rounded-full border border-slate-200 px-5 py-2.5 text-sm font-medium text-[#312E81] hover:bg-[#EFF6FF] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <>
                {/* Role Switcher */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-5">
                  <div className="inline-flex rounded-full bg-[#EFF6FF] p-1">
                    {(['STUDENT', 'FACULTY', 'ADMIN'] as UserRole[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => handleRoleSwitch(r)}
                        className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                          role === r
                            ? 'bg-[#4F46E5] text-white shadow-sm'
                            : 'text-[#312E81]/80 hover:text-[#312E81]'
                        }`}
                      >
                        {r === 'STUDENT' ? 'Student' : r === 'FACULTY' ? 'Faculty' : 'Admin'}
                      </button>
                    ))}
                  </div>

                  {role === 'STUDENT' && (
                    <div className="inline-flex rounded-full border border-slate-200 p-0.5 text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => {
                          setMode('login');
                          setError(null);
                        }}
                        className={`rounded-full px-3.5 py-1 transition-colors cursor-pointer ${
                          mode === 'login' ? 'bg-[#312E81] text-white' : 'text-slate-600'
                        }`}
                      >
                        Sign In
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMode('register');
                          setError(null);
                        }}
                        className={`rounded-full px-3.5 py-1 transition-colors cursor-pointer ${
                          mode === 'register' ? 'bg-[#312E81] text-white' : 'text-slate-600'
                        }`}
                      >
                        Register
                      </button>
                    </div>
                  )}
                </div>

                {error && (
                  <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#DC5252]/30 bg-red-50 p-3 text-sm text-[#DC5252]">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {mode === 'login' ? (
                  <div className="mt-6 space-y-6">
                    <form onSubmit={handleLoginSubmit} className="space-y-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          {role === 'STUDENT' ? 'College Email or USN' : 'College Email'}
                        </label>
                        <div className="relative mt-1.5">
                          <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                          <input
                            type="text"
                            required
                            value={identifier}
                            onChange={(e) => setIdentifier(e.target.value)}
                            placeholder={
                              role === 'STUDENT'
                                ? 'aarav.sharma@attendease.edu or 1MS23CS014'
                                : role === 'FACULTY'
                                ? 'meera.nair@attendease.edu'
                                : 'admin@attendease.edu'
                            }
                            className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3.5 text-sm focus:border-[#4F46E5] focus:outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          {role === 'ADMIN' && portalStatus?.adminPasscodeEnvActive
                            ? 'Administrator Passcode'
                            : 'Password'}
                        </label>
                        <div className="relative mt-1.5">
                          <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                          <input
                            type="password"
                            required
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder={
                              role === 'ADMIN' && portalStatus?.adminPasscodeEnvActive
                                ? 'Enter configured administrator passcode'
                                : 'Enter your password'
                            }
                            className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3.5 text-sm focus:border-[#4F46E5] focus:outline-none"
                          />
                        </div>
                        {role === 'ADMIN' && portalStatus?.adminPasscodeEnvActive && (
                          <p className="mt-1.5 text-[11px] text-slate-500">
                            Protected by environment administrator passcode for{' '}
                            <span className="font-mono font-semibold text-[#312E81]">
                              {portalStatus.adminEmail}
                            </span>
                            .
                          </p>
                        )}
                      </div>

                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full rounded-full bg-[#4F46E5] px-4 py-3 text-sm font-semibold text-white shadow-sm shadow-[#4F46E5]/25 hover:bg-[#4338CA] disabled:opacity-60 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5]"
                      >
                        {submitting
                          ? 'Signing In...'
                          : `Sign In to ${
                              role === 'STUDENT'
                                ? 'Student'
                                : role === 'FACULTY'
                                ? 'Faculty'
                                : 'Admin'
                            } Portal`}
                      </button>
                    </form>

                    {/* First-run demo/admin password claim form (never hardcoded passwords) */}
                    {showClaimBox && (
                      <form
                        onSubmit={handleClaimSubmit}
                        className="rounded-2xl border border-[#8B5CF6]/25 bg-[#EDE9FE]/50 p-4"
                      >
                        <div className="flex items-start gap-2.5">
                          <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-[#8B5CF6]" />
                          <div className="flex-1">
                            <p className="text-xs font-semibold text-[#312E81]">
                              First-Run Setup:{' '}
                              {role === 'ADMIN'
                                ? `Claim Administrator Account (${portalStatus?.adminEmail})`
                                : role === 'FACULTY'
                                ? `Set Password for ${portalStatus?.facultyDemoName}`
                                : `Set Password for Demo Student (${portalStatus?.studentDemoName})`}
                            </p>
                            <p className="mt-1 text-xs text-slate-600">
                              No password is set on this account yet. Choose a password (min 6
                              characters) to activate and sign in immediately.
                            </p>
                            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                              <input
                                type="password"
                                minLength={6}
                                required
                                value={claimPassword}
                                onChange={(e) => setClaimPassword(e.target.value)}
                                placeholder="Choose initial password"
                                className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-[#8B5CF6] focus:outline-none"
                              />
                              <button
                                type="submit"
                                disabled={submitting}
                                className="rounded-full bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#7C3AED] whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                Activate &amp; Sign In
                              </button>
                            </div>
                          </div>
                        </div>
                      </form>
                    )}

                    <div className="relative">
                      <div className="absolute inset-0 flex items-center">
                        <div className="w-full border-t border-slate-200" />
                      </div>
                      <div className="relative flex justify-center text-xs">
                        <span className="bg-white px-3 text-slate-500">or continue with</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleGoogleLogin}
                      disabled={submitting}
                      className="flex w-full items-center justify-center gap-2.5 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#312E81] shadow-xs hover:bg-[#EFF6FF] transition-colors cursor-pointer"
                    >
                      <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                        />
                      </svg>
                      <span>Sign in with Google</span>
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleRegisterSubmit} className="mt-6 space-y-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          Student Name
                        </label>
                        <input
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="e.g., Priya Nair"
                          className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#4F46E5] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">USN</label>
                        <input
                          type="text"
                          required
                          value={usn}
                          onChange={(e) => setUsn(e.target.value)}
                          placeholder="e.g., 1MS23CS042"
                          className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm uppercase focus:border-[#4F46E5] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          College Email
                        </label>
                        <input
                          type="email"
                          required
                          value={regEmail}
                          onChange={(e) => setRegEmail(e.target.value)}
                          placeholder="priya.nair@attendease.edu"
                          className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#4F46E5] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          Password
                        </label>
                        <input
                          type="password"
                          required
                          minLength={6}
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          placeholder="Minimum 6 characters"
                          className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#4F46E5] focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700">
                          Department
                        </label>
                        <select
                          value={department}
                          onChange={(e) => setDepartment(e.target.value)}
                          className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#4F46E5] focus:outline-none"
                        >
                          {DEPARTMENTS.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          Semester
                        </label>
                        <select
                          value={semester}
                          onChange={(e) => setSemester(e.target.value)}
                          className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#4F46E5] focus:outline-none"
                        >
                          {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                            <option key={s} value={String(s)}>
                              Semester {s}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          Section
                        </label>
                        <select
                          value={section}
                          onChange={(e) => setSection(e.target.value)}
                          className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#4F46E5] focus:outline-none"
                        >
                          {['A', 'B', 'C'].map((sec) => (
                            <option key={sec} value={sec}>
                              Section {sec}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full rounded-full bg-[#4F46E5] px-4 py-3 text-sm font-semibold text-white shadow-sm shadow-[#4F46E5]/25 hover:bg-[#4338CA] disabled:opacity-60 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5]"
                    >
                      {submitting ? 'Creating Student Account...' : 'Create Student Account'}
                    </button>
                  </form>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
