import React, { useState } from 'react';
import { CheckCircle2, KeyRound, Loader2, ShieldCheck, Target, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { StudentDashboardData } from '../../types/attendease';
import { apiRequest } from '../../utils/api';

interface ProfileSettingsViewProps {
  mode: 'profile' | 'settings';
  dashboard: StudentDashboardData;
  onUpdateGoal: (targetPercentage: number) => Promise<void>;
  onRefreshDashboard: () => Promise<void>;
}

export const ProfileSettingsView: React.FC<ProfileSettingsViewProps> = ({
  mode,
  dashboard,
  onUpdateGoal,
  onRefreshDashboard,
}) => {
  const { token, refreshUser } = useAuth();

  // Profile form state
  const [fullName, setFullName] = useState(dashboard.user.fullName);
  const [section, setSection] = useState(dashboard.student.section);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Settings form state
  const [goal, setGoal] = useState(dashboard.student.targetPercentage);
  const [savingGoal, setSavingGoal] = useState(false);
  const [goalMsg, setGoalMsg] = useState<string | null>(null);
  const [goalErr, setGoalErr] = useState<string | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<string | null>(null);
  const [passwordErr, setPasswordErr] = useState<string | null>(null);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingProfile(true);
    setProfileMsg(null);
    setProfileError(null);
    try {
      await apiRequest('/api/student/profile', {
        method: 'PATCH',
        token,
        body: { fullName: fullName.trim(), section: section.trim().toUpperCase() },
      });
      await Promise.all([refreshUser(), onRefreshDashboard()]);
      setProfileMsg('Profile details saved successfully.');
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingGoal(true);
    setGoalMsg(null);
    setGoalErr(null);
    try {
      await onUpdateGoal(goal);
      setGoalMsg(`Personal attendance goal updated to ${goal}%.`);
    } catch (err) {
      setGoalErr(err instanceof Error ? err.message : 'Unable to update attendance goal.');
    } finally {
      setSavingGoal(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setPasswordMsg(null);
    setPasswordErr(null);
    if (newPassword.length < 6) {
      setPasswordErr('New password must be at least 6 characters.');
      return;
    }
    setSavingPassword(true);
    try {
      await apiRequest('/api/student/profile', {
        method: 'PATCH',
        token,
        body: { newPassword },
      });
      setNewPassword('');
      setPasswordMsg('Account password updated securely.');
    } catch (err) {
      setPasswordErr(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#312E81]">
          {mode === 'profile' ? 'My Academic Profile' : 'Portal Settings & Goals'}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {mode === 'profile'
            ? 'Review your institutional enrollment record and update your personal details.'
            : 'Configure your personal attendance goal, security password, and policy preferences.'}
        </p>
      </div>

      {mode === 'profile' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Identity Card */}
          <div className="attendease-card rounded-2xl p-6 lg:col-span-5">
            <div className="flex items-center gap-4">
              <img
                src={
                  dashboard.user.avatarUrl ||
                  '/src/assets/images/avatar_student_portrait_1796393023349.jpg'
                }
                alt={dashboard.user.fullName}
                referrerPolicy="no-referrer"
                className="h-20 w-20 rounded-2xl border-2 border-[#EFF6FF] object-cover shadow-sm"
              />
              <div>
                <h2 className="font-display text-xl font-bold text-[#312E81]">
                  {dashboard.user.fullName}
                </h2>
                <p className="font-mono text-xs font-semibold text-[#4F46E5]">
                  USN: {dashboard.student.usn}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">{dashboard.user.email}</p>
              </div>
            </div>

            <div className="mt-6 divide-y divide-slate-100 text-xs">
              <div className="flex justify-between py-3">
                <span className="text-slate-500">Department</span>
                <span className="font-semibold text-[#312E81]">{dashboard.student.department}</span>
              </div>
              <div className="flex justify-between py-3">
                <span className="text-slate-500">Current Semester</span>
                <span className="font-mono font-semibold text-[#312E81]">
                  Semester {dashboard.student.semester}
                </span>
              </div>
              <div className="flex justify-between py-3">
                <span className="text-slate-500">Section</span>
                <span className="font-mono font-semibold text-[#312E81]">
                  Section {dashboard.student.section}
                </span>
              </div>
              <div className="flex justify-between py-3">
                <span className="text-slate-500">Academic Year</span>
                <span className="font-mono font-semibold text-[#312E81]">
                  {dashboard.student.academicYear}
                </span>
              </div>
              <div className="flex justify-between py-3">
                <span className="text-slate-500">Enrolled Subjects</span>
                <span className="font-mono font-semibold text-[#4F46E5] tabular-nums">
                  {dashboard.subjects.length} courses
                </span>
              </div>
            </div>
          </div>

          {/* Edit Form */}
          <form
            onSubmit={handleSaveProfile}
            className="attendease-card rounded-2xl p-6 lg:col-span-7 space-y-5 self-start"
          >
            <div className="flex items-center gap-2 border-b border-slate-100 pb-4">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#4F46E5]">
                <User className="h-4 w-4" />
              </span>
              <h2 className="font-display text-base font-bold text-[#312E81]">
                Edit Profile Information
              </h2>
            </div>

            {profileMsg && (
              <div className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 p-3 text-xs font-medium text-teal-800">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#14B8A6]" />
                <span>{profileMsg}</span>
              </div>
            )}
            {profileError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-[#DC5252]">
                {profileError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#312E81]">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#312E81]">Section</label>
                <select
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-[#4F46E5] focus:outline-none"
                >
                  {['A', 'B', 'C'].map((sec) => (
                    <option key={sec} value={sec}>
                      Section {sec}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500">
                  USN (Registrar Locked)
                </label>
                <input
                  type="text"
                  disabled
                  value={dashboard.student.usn}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm text-slate-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 rounded-full bg-[#4F46E5] px-6 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#4338CA] disabled:opacity-60 transition-all cursor-pointer"
            >
              {savingProfile && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{savingProfile ? 'Saving Changes...' : 'Save Profile Changes'}</span>
            </button>
          </form>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Goal Settings */}
          <form
            onSubmit={handleSaveGoal}
            className="attendease-card rounded-2xl p-6 lg:col-span-6 space-y-5"
          >
            <div className="flex items-center gap-2 border-b border-slate-100 pb-4">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EDE9FE] text-[#8B5CF6]">
                <Target className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-display text-base font-bold text-[#312E81]">
                  Personal Attendance Target
                </h2>
                <p className="text-xs text-slate-500">
                  Used across dashboard progress rings and recovery plans
                </p>
              </div>
            </div>

            {goalMsg && (
              <div className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 p-3 text-xs font-medium text-teal-800">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#14B8A6]" />
                <span>{goalMsg}</span>
              </div>
            )}
            {goalErr && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-[#DC5252]">
                {goalErr}
              </div>
            )}

            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-[#312E81]">
                <span>Target Attendance Percentage</span>
                <span className="font-mono text-lg font-bold text-[#8B5CF6] tabular-nums">
                  {goal}%
                </span>
              </div>
              <input
                type="range"
                min={50}
                max={100}
                value={goal}
                onChange={(e) => setGoal(Number(e.target.value))}
                className="mt-3 w-full accent-[#8B5CF6]"
              />
              <div className="mt-2 flex gap-2">
                {[75, 80, 85, 90].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setGoal(preset)}
                    className={`rounded-full px-3 py-1 font-mono text-xs font-semibold transition-colors cursor-pointer ${
                      goal === preset
                        ? 'bg-[#8B5CF6] text-white'
                        : 'bg-[#EFF6FF]/65 text-slate-700 hover:bg-[#EFF6FF]'
                    }`}
                  >
                    {preset}%
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={savingGoal}
              className="inline-flex items-center gap-2 rounded-full bg-[#8B5CF6] px-6 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#7C3AED] disabled:opacity-60 transition-all cursor-pointer"
            >
              {savingGoal && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{savingGoal ? 'Updating Target...' : 'Save Attendance Goal'}</span>
            </button>
          </form>

          {/* Security Password Update */}
          <form
            onSubmit={handlePasswordChange}
            className="attendease-card rounded-2xl p-6 lg:col-span-6 space-y-5"
          >
            <div className="flex items-center gap-2 border-b border-slate-100 pb-4">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#4F46E5]">
                <KeyRound className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-display text-base font-bold text-[#312E81]">
                  Account Password &amp; Security
                </h2>
                <p className="text-xs text-slate-500">Update your AttendEase sign-in password</p>
              </div>
            </div>

            {passwordMsg && (
              <div className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 p-3 text-xs font-medium text-teal-800">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#14B8A6]" />
                <span>{passwordMsg}</span>
              </div>
            )}
            {passwordErr && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-[#DC5252]">
                {passwordErr}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#312E81]">New Password</label>
              <input
                type="password"
                minLength={6}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter at least 6 characters"
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20"
              />
            </div>

            <button
              type="submit"
              disabled={savingPassword}
              className="inline-flex items-center gap-2 rounded-full bg-[#4F46E5] px-6 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#4338CA] disabled:opacity-60 transition-all cursor-pointer"
            >
              {savingPassword && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{savingPassword ? 'Updating Password...' : 'Update Password'}</span>
            </button>

            <div className="flex items-start gap-2.5 rounded-xl bg-[#EFF6FF]/65 p-3.5 text-xs text-slate-600">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#4F46E5]" />
              <span>
                Institutional attendance rules apply automatically: minimum 75% required per
                subject, and approved leaves do not increment attended counts.
              </span>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
