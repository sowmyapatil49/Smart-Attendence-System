import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  LogOut,
  Megaphone,
  Menu,
  Search,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../../context/AuthContext';
import { AttendanceStatus, LeaveItem, SessionAttendanceStatus } from '../../types/attendease';
import { apiRequest } from '../../utils/api';
import { downloadCsvReport, downloadPdfReport } from '../../utils/exportReports';
import { StudentSearchPanel } from '../shared/StudentSearchPanel';

interface FacultySubject {
  id: number;
  code: string;
  name: string;
  department: string;
  semester: number;
  credits: number;
  enrolledCount: number;
  totalConducted: number;
  attended: number;
  absent: number;
  percentage: number;
  statusBand?: AttendanceStatus;
}

interface RosterStudent {
  studentId: number;
  userId: number;
  fullName: string;
  email: string;
  usn: string;
  semester: number;
  section: string;
  totalConducted: number;
  attended: number;
  absent: number;
  onLeave: number;
  percentage: number;
  statusBand?: AttendanceStatus;
  currentDateStatus: SessionAttendanceStatus | null;
  currentDateRemarks: string;
}

type StandingFilter = 'ALL' | 'BELOW75' | '75TO84' | '85PLUS';

const NAV_ITEMS = [
  { id: 'overview', label: 'Assigned Subjects', icon: BookOpen },
  { id: 'mark', label: 'Mark Attendance', icon: ClipboardCheck },
  { id: 'search', label: 'Student Search', icon: Search },
  { id: 'leaves', label: 'Leave Approvals', icon: FileText },
  { id: 'reports', label: 'Subject Reports', icon: BarChart3 },
  { id: 'announcements', label: 'Announcements', icon: Megaphone },
];

export const FacultyPortal: React.FC = () => {
  const { user, token, logout } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [subjects, setSubjects] = useState<FacultySubject[]>([]);
  const [pendingLeavesCount, setPendingLeavesCount] = useState(0);
  const [selectedSubjectId, setSelectedSubjectId] = useState<number | null>(null);

  // Attendance marking state
  const [markDate, setMarkDate] = useState('2026-12-04');
  const [markSlot, setMarkSlot] = useState('09:00 AM');
  const [roster, setRoster] = useState<RosterStudent[]>([]);
  const [standingFilter, setStandingFilter] = useState<StandingFilter>('ALL');
  const [draftStatuses, setDraftStatuses] = useState<Record<number, SessionAttendanceStatus>>({});
  const [draftRemarks, setDraftRemarks] = useState<Record<number, string>>({});
  const [savingAttendance, setSavingAttendance] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [inspectedStudent, setInspectedStudent] = useState<RosterStudent | null>(null);

  // Leaves state
  const [leaves, setLeaves] = useState<LeaveItem[]>([]);
  const [reviewNotes, setReviewNotes] = useState<Record<number, string>>({});

  // Announcement state
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [annStatus, setAnnStatus] = useState<string | null>(null);
  const [portalError, setPortalError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    if (!token) return;
    try {
      const res = await apiRequest<{
        subjects: FacultySubject[];
        pendingLeavesCount: number;
      }>('/api/faculty/overview', { token });
      setSubjects(res.subjects);
      setPendingLeavesCount(res.pendingLeavesCount);
      setPortalError(null);
      if (res.subjects.length > 0) {
        setSelectedSubjectId((prev) => prev ?? res.subjects[0].id);
      }
    } catch (err) {
      setPortalError(err instanceof Error ? err.message : 'Unable to load faculty overview.');
    }
  }, [token]);

  const loadRoster = useCallback(async () => {
    if (!token || !selectedSubjectId) return;
    try {
      const res = await apiRequest<{ roster: RosterStudent[] }>(
        `/api/faculty/subjects/${selectedSubjectId}/students?date=${encodeURIComponent(
          markDate
        )}&slot=${encodeURIComponent(markSlot)}`,
        { token }
      );
      setRoster(res.roster);
      const nextStatuses: Record<number, SessionAttendanceStatus> = {};
      const nextRemarks: Record<number, string> = {};
      for (const st of res.roster) {
        nextStatuses[st.studentId] = st.currentDateStatus || 'PRESENT';
        nextRemarks[st.studentId] = st.currentDateRemarks || '';
      }
      setDraftStatuses(nextStatuses);
      setDraftRemarks(nextRemarks);
    } catch (err) {
      setPortalError(err instanceof Error ? err.message : 'Unable to load subject roster.');
    }
  }, [token, selectedSubjectId, markDate, markSlot]);

  const loadLeaves = useCallback(async () => {
    if (!token) return;
    try {
      const res = await apiRequest<{ leaves: LeaveItem[] }>('/api/faculty/leaves', { token });
      setLeaves(res.leaves);
    } catch (err) {
      setPortalError(err instanceof Error ? err.message : 'Unable to load leave requests.');
    }
  }, [token]);

  useEffect(() => {
    loadOverview();
    loadLeaves();
  }, [loadOverview, loadLeaves]);

  useEffect(() => {
    setSaveFeedback(null);
    loadRoster();
  }, [loadRoster]);

  const handleSaveAttendance = async () => {
    if (!token || !selectedSubjectId || roster.length === 0) return;
    setSavingAttendance(true);
    setSaveFeedback(null);
    setPortalError(null);
    try {
      await apiRequest('/api/faculty/attendance', {
        method: 'POST',
        token,
        body: {
          subjectId: selectedSubjectId,
          date: markDate,
          sessionSlot: markSlot,
          entries: roster.map((st) => ({
            studentId: st.studentId,
            status: draftStatuses[st.studentId] || 'PRESENT',
            remarks: draftRemarks[st.studentId] || '',
          })),
        },
      });
      setSaveFeedback(`Saved attendance for ${roster.length} students on ${markDate} (${markSlot}).`);
      await Promise.all([loadRoster(), loadOverview()]);
    } catch (err) {
      setPortalError(err instanceof Error ? err.message : 'Unable to save attendance.');
    } finally {
      setSavingAttendance(false);
    }
  };

  const handleLeaveAction = async (leaveId: number, status: 'APPROVED' | 'REJECTED') => {
    if (!token) return;
    setPortalError(null);
    try {
      await apiRequest(`/api/faculty/leaves/${leaveId}`, {
        method: 'PATCH',
        token,
        body: { status, reviewNote: reviewNotes[leaveId] || '' },
      });
      await Promise.all([loadLeaves(), loadOverview()]);
    } catch (err) {
      setPortalError(err instanceof Error ? err.message : 'Unable to process leave decision.');
    }
  };

  const handleSendAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !selectedSubjectId) return;
    setAnnStatus(null);
    setPortalError(null);
    try {
      const res = await apiRequest<{ notifiedCount: number }>('/api/faculty/announcements', {
        method: 'POST',
        token,
        body: {
          subjectId: selectedSubjectId,
          title: annTitle,
          message: annMessage,
        },
      });
      setAnnTitle('');
      setAnnMessage('');
      setAnnStatus(`Announcement delivered to ${res.notifiedCount} enrolled students.`);
    } catch (err) {
      setPortalError(err instanceof Error ? err.message : 'Failed to send announcement.');
    }
  };

  const activeSubject = subjects.find((s) => s.id === selectedSubjectId) || null;

  const lowAttendanceRoster = useMemo(
    () => roster.filter((r) => r.totalConducted > 0 && r.percentage < 75),
    [roster]
  );

  const filteredRoster = useMemo(() => {
    return roster.filter((st) => {
      if (standingFilter === 'BELOW75') return st.totalConducted > 0 && st.percentage < 75;
      if (standingFilter === '75TO84') {
        return st.totalConducted > 0 && st.percentage >= 75 && st.percentage < 85;
      }
      if (standingFilter === '85PLUS') return st.totalConducted > 0 && st.percentage >= 85;
      return true;
    });
  }, [roster, standingFilter]);

  const dailySummary = useMemo(() => {
    let present = 0;
    let absent = 0;
    let late = 0;
    let onLeave = 0;
    for (const st of roster) {
      const status = draftStatuses[st.studentId] || 'PRESENT';
      if (status === 'PRESENT') present += 1;
      else if (status === 'ABSENT') absent += 1;
      else if (status === 'LATE') late += 1;
      else if (status === 'ON_LEAVE') onLeave += 1;
    }
    const conductedCount = present + late + absent;
    const sessionPct = conductedCount > 0 ? ((present + late) / conductedCount) * 100 : 0;
    return { present, absent, late, onLeave, sessionPct };
  }, [roster, draftStatuses]);

  const standingTabs: { id: StandingFilter; label: string }[] = [
    { id: 'ALL', label: `All Students (${roster.length})` },
    { id: 'BELOW75', label: `Low Attendance <75% (${lowAttendanceRoster.length})` },
    {
      id: '75TO84',
      label: `Warning 75–84% (${
        roster.filter((r) => r.totalConducted > 0 && r.percentage >= 75 && r.percentage < 85).length
      })`,
    },
    {
      id: '85PLUS',
      label: `Safe 85%+ (${roster.filter((r) => r.totalConducted > 0 && r.percentage >= 85).length})`,
    },
  ];

  return (
    <div className="attendease-canvas flex min-h-screen text-[#312E81]">
      {/* Desktop Sidebar */}
      <aside className="attendease-sidebar hidden lg:flex lg:w-68 lg:flex-col lg:justify-between text-white shrink-0 shadow-xl">
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex items-center gap-3 border-b border-white/10 px-6 py-5 shrink-0">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#4F46E5] to-[#8B5CF6] text-white shadow-sm">
              <GraduationCap className="h-5 w-5" />
            </span>
            <span className="font-display text-lg font-bold tracking-tight">AttendEase</span>
          </div>

          <nav className="mt-4 flex-1 space-y-1 overflow-y-auto px-3 pb-4">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`group flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-white ${
                    active
                      ? 'bg-[#4F46E5] text-white shadow-md shadow-[#1E1B4B]/40'
                      : 'text-indigo-100/85 hover:bg-white/10 hover:text-white hover:translate-x-0.5'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'leaves' && pendingLeavesCount > 0 && (
                    <span className="rounded-full bg-[#8B5CF6] px-2 py-0.5 font-mono text-[11px] font-semibold text-white tabular-nums">
                      {pendingLeavesCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-white/10 p-4">
          <div className="mb-3 rounded-xl bg-white/5 px-3 py-2.5">
            <p className="truncate text-sm font-semibold text-white">{user?.fullName}</p>
            <p className="text-xs text-indigo-200">
              {user?.facultyProfile?.designation || 'Faculty Portal'}
            </p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-indigo-100 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#1E1B4B]/60 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="attendease-sidebar relative z-10 flex max-h-screen w-68 flex-col justify-between text-white">
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="flex items-center justify-between border-b border-white/10 px-5 py-4 shrink-0">
                <div className="flex items-center gap-2.5">
                  <GraduationCap className="h-5 w-5 text-indigo-300" />
                  <span className="font-display text-lg font-bold">AttendEase</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  className="rounded-lg p-1 text-indigo-100 hover:bg-white/10"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="mt-4 flex-1 space-y-1 overflow-y-auto px-3 pb-4">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileNavOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                        activeTab === item.id ? 'bg-[#4F46E5] text-white' : 'text-indigo-100/85 hover:bg-white/10'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </span>
                      {item.id === 'leaves' && pendingLeavesCount > 0 && (
                        <span className="rounded-full bg-[#8B5CF6] px-2 py-0.5 font-mono text-[11px] font-semibold text-white tabular-nums">
                          {pendingLeavesCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>
            <div className="border-t border-white/10 p-4">
              <button
                type="button"
                onClick={logout}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-indigo-100 hover:bg-white/10"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-indigo-100 bg-white/90 px-4 py-3.5 backdrop-blur-md sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="rounded-xl border border-indigo-100 p-2 text-[#312E81] hover:bg-[#EFF6FF] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="text-xs font-medium text-slate-500">
              <span>Faculty Console</span>
              <span className="mx-2">/</span>
              <span className="font-semibold text-[#312E81]">
                {NAV_ITEMS.find((n) => n.id === activeTab)?.label}
              </span>
            </div>
          </div>

          {subjects.length > 0 && (
            <select
              value={selectedSubjectId ? String(selectedSubjectId) : ''}
              onChange={(e) => setSelectedSubjectId(Number(e.target.value))}
              aria-label="Select assigned subject"
              className="max-w-[52vw] truncate rounded-full border border-indigo-200 bg-[#EFF6FF] px-3.5 py-1.5 text-xs font-semibold text-[#312E81] focus:border-[#4F46E5] focus:outline-none sm:max-w-xs"
            >
              {subjects.map((s) => (
                <option key={s.id} value={String(s.id)}>
                  {s.code} — {s.name}
                </option>
              ))}
            </select>
          )}
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-8 space-y-6">
          {portalError && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-[#DC5252]">
              {portalError}
            </div>
          )}

          {activeTab === 'overview' && (
            <>
              <div className="attendease-card flex flex-col justify-between gap-4 rounded-2xl p-6 sm:flex-row sm:items-center">
                <div>
                  <h1 className="font-display text-2xl font-bold text-[#312E81]">
                    Faculty Academic Overview
                  </h1>
                  <p className="mt-1 text-sm text-slate-600">
                    {user?.facultyProfile?.department || 'Academic Department'} ·{' '}
                    {subjects.length} assigned subjects · {pendingLeavesCount} pending leave
                    approvals
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-center">
                  <button
                    type="button"
                    onClick={() => setActiveTab('search')}
                    className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-white px-4 py-2.5 text-xs font-semibold text-[#312E81] shadow-xs hover:bg-[#EFF6FF] transition-all cursor-pointer"
                  >
                    <Search className="h-3.5 w-3.5 text-[#4F46E5]" />
                    <span>Student Search</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('mark')}
                    className="rounded-full bg-gradient-to-r from-[#4F46E5] to-[#8B5CF6] px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:opacity-95 transition-all cursor-pointer"
                  >
                    Mark Daily Attendance
                  </button>
                </div>
              </div>

              {/* Low Attendance Alert Banner for active subject */}
              {activeSubject && (
                <div className="attendease-card flex flex-col justify-between gap-4 rounded-2xl border border-amber-200/80 bg-gradient-to-r from-amber-50/70 via-white to-rose-50/50 p-5 sm:flex-row sm:items-center">
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-[#DC5252]">
                      <AlertTriangle className="h-5 w-5" />
                    </span>
                    <div>
                      <h2 className="font-display text-sm font-bold text-[#312E81]">
                        Low-Attendance Identification ({activeSubject.code})
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-600">
                        {lowAttendanceRoster.length === 0
                          ? `All ${roster.length} enrolled students in ${activeSubject.code} meet the 75% threshold.`
                          : `${lowAttendanceRoster.length} student${
                              lowAttendanceRoster.length === 1 ? ' is' : 's are'
                            } below 75%: ${lowAttendanceRoster
                              .slice(0, 3)
                              .map((s) => `${s.fullName} (${s.percentage.toFixed(1)}%)`)
                              .join(', ')}${lowAttendanceRoster.length > 3 ? '...' : ''}`}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setStandingFilter('BELOW75');
                      setActiveTab('reports');
                    }}
                    className="rounded-full border border-rose-200 bg-white px-4 py-2 text-xs font-semibold text-[#DC5252] hover:bg-rose-50 cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    Review Low-Attendance List
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {subjects.map((sub) => (
                  <div
                    key={sub.id}
                    className="attendease-card rounded-2xl p-6 flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5"
                  >
                    <div>
                      <p className="font-mono text-xs font-semibold text-[#4F46E5]">{sub.code}</p>
                      <h3 className="mt-1 font-display text-lg font-bold text-[#312E81]">
                        {sub.name}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        Semester {sub.semester} · {sub.enrolledCount} enrolled students
                      </p>
                    </div>
                    <div className="mt-5 flex items-end justify-between border-t border-indigo-100/70 pt-4">
                      <div>
                        <p className="text-xs text-slate-500">Class Average</p>
                        <p className="font-mono text-2xl font-bold text-[#312E81] tabular-nums">
                          {sub.percentage.toFixed(1)}%
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSubjectId(sub.id);
                          setActiveTab('mark');
                        }}
                        className="rounded-full bg-[#EFF6FF] px-3.5 py-1.5 text-xs font-semibold text-[#4F46E5] hover:bg-[#4F46E5] hover:text-white transition-colors cursor-pointer"
                      >
                        Open Roster
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {subjects.length > 0 && (
                <div className="attendease-card rounded-2xl p-6">
                  <h2 className="font-display text-base font-bold text-[#312E81]">
                    Subject-Wise Class Attendance Comparison
                  </h2>
                  <div className="mt-4 h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={subjects}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                        <XAxis dataKey="code" tick={{ fontSize: 12, fill: '#64748B' }} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748B' }} />
                        <Tooltip formatter={(v) => `${v ?? 0}%`} />
                        <ReferenceLine y={75} stroke="#DC5252" strokeDasharray="4 4" label="75%" />
                        <Bar
                          dataKey="percentage"
                          name="Attendance %"
                          fill="#4F46E5"
                          radius={[6, 6, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </>
          )}

          {activeTab === 'mark' && (
            <div className="space-y-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <h1 className="font-display text-2xl font-bold text-[#312E81]">
                    Mark &amp; Edit Daily Attendance
                  </h1>
                  <p className="mt-1 text-sm text-slate-600">
                    {activeSubject
                      ? `${activeSubject.code} — ${activeSubject.name}`
                      : 'Select an assigned subject'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="date"
                    value={markDate}
                    onChange={(e) => setMarkDate(e.target.value)}
                    className="rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs font-mono focus:border-[#4F46E5] focus:outline-none"
                  />
                  <select
                    value={markSlot}
                    onChange={(e) => setMarkSlot(e.target.value)}
                    className="rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs focus:border-[#4F46E5] focus:outline-none"
                  >
                    {['09:00 AM', '10:15 AM', '11:30 AM', '02:00 PM', '03:15 PM'].map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      const next: Record<number, SessionAttendanceStatus> = {};
                      roster.forEach((r) => {
                        next[r.studentId] = 'PRESENT';
                      });
                      setDraftStatuses(next);
                    }}
                    className="rounded-full border border-indigo-200 bg-white px-4 py-2 text-xs font-semibold text-[#312E81] shadow-xs hover:bg-[#EFF6FF] transition-colors cursor-pointer"
                  >
                    Mark All Present
                  </button>
                </div>
              </div>

              {/* Daily Session Attendance Summary */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div className="attendease-card rounded-2xl p-4">
                  <p className="text-[11px] font-semibold text-slate-500">Session Date &amp; Slot</p>
                  <p className="mt-1 font-mono text-sm font-bold text-[#312E81] tabular-nums">
                    {markDate}
                  </p>
                  <p className="font-mono text-[11px] text-[#4F46E5]">{markSlot}</p>
                </div>
                <div className="attendease-card rounded-2xl bg-gradient-to-br from-white to-teal-50/60 p-4">
                  <p className="text-[11px] font-semibold text-slate-500">Present (+Late)</p>
                  <p className="mt-1 font-mono text-2xl font-bold text-[#0F766E] tabular-nums">
                    {dailySummary.present + dailySummary.late}
                  </p>
                  <p className="text-[11px] text-slate-500">{dailySummary.late} late entries</p>
                </div>
                <div className="attendease-card rounded-2xl bg-gradient-to-br from-white to-rose-50/60 p-4">
                  <p className="text-[11px] font-semibold text-slate-500">Absent</p>
                  <p className="mt-1 font-mono text-2xl font-bold text-[#DC5252] tabular-nums">
                    {dailySummary.absent}
                  </p>
                  <p className="text-[11px] text-slate-500">Marked absent</p>
                </div>
                <div className="attendease-card rounded-2xl bg-gradient-to-br from-white to-[#EFF6FF] p-4">
                  <p className="text-[11px] font-semibold text-slate-500">On Leave</p>
                  <p className="mt-1 font-mono text-2xl font-bold text-[#4F46E5] tabular-nums">
                    {dailySummary.onLeave}
                  </p>
                  <p className="text-[11px] text-slate-500">Approved leave</p>
                </div>
                <div className="attendease-card rounded-2xl bg-gradient-to-br from-white to-[#EDE9FE]/60 p-4">
                  <p className="text-[11px] font-semibold text-slate-500">Session Rate</p>
                  <p className="mt-1 font-mono text-2xl font-bold text-[#312E81] tabular-nums">
                    {dailySummary.sessionPct.toFixed(1)}%
                  </p>
                  <p className="text-[11px] text-slate-500">{roster.length} enrolled</p>
                </div>
              </div>

              {saveFeedback && (
                <div className="flex items-center gap-2 rounded-2xl border border-[#14B8A6]/30 bg-teal-50 p-3.5 text-xs font-medium text-teal-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#14B8A6]" />
                  <span>{saveFeedback}</span>
                </div>
              )}

              {/* Standing Filter Tabs */}
              <div className="flex flex-wrap items-center gap-2">
                {standingTabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStandingFilter(tab.id)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      standingFilter === tab.id
                        ? 'bg-[#4F46E5] text-white'
                        : 'border border-indigo-100 bg-white text-slate-600 hover:bg-[#EFF6FF] hover:text-[#312E81]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="attendease-card overflow-hidden rounded-2xl">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-indigo-100 bg-[#EFF6FF]/70 text-slate-600">
                      <tr>
                        <th className="px-5 py-3.5 font-semibold">USN</th>
                        <th className="px-5 py-3.5 font-semibold">Student Name</th>
                        <th className="px-5 py-3.5 font-semibold">Current %</th>
                        <th className="px-5 py-3.5 font-semibold">Status</th>
                        <th className="px-5 py-3.5 font-semibold">Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-indigo-100/60">
                      {filteredRoster.map((st) => {
                        const chosen = draftStatuses[st.studentId] || 'PRESENT';
                        return (
                          <tr key={st.studentId} className="hover:bg-[#EFF6FF]/45">
                            <td className="px-5 py-3.5 font-mono font-semibold text-[#312E81]">
                              {st.usn}
                            </td>
                            <td className="px-5 py-3.5">
                              <button
                                type="button"
                                onClick={() => setInspectedStudent(st)}
                                className="font-semibold text-[#312E81] hover:text-[#4F46E5] hover:underline text-left cursor-pointer"
                              >
                                {st.fullName}
                              </button>
                              <p className="text-[11px] text-slate-500">
                                Sem {st.semester} · Sec {st.section}
                              </p>
                            </td>
                            <td className="px-5 py-3.5 font-mono tabular-nums">
                              <span
                                className={`font-bold ${
                                  st.percentage >= 85
                                    ? 'text-teal-700'
                                    : st.percentage >= 75
                                    ? 'text-amber-700'
                                    : 'text-[#DC5252]'
                                }`}
                              >
                                {st.percentage.toFixed(1)}%
                              </span>
                              <span className="ml-1 text-slate-400">
                                ({st.attended}/{st.totalConducted})
                              </span>
                              {st.totalConducted > 0 && st.percentage < 75 && (
                                <span className="ml-2 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 font-sans text-[10px] font-semibold text-[#DC5252]">
                                  Low Attendance
                                </span>
                              )}
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="inline-flex rounded-full bg-[#EFF6FF] p-0.5">
                                {(
                                  ['PRESENT', 'ABSENT', 'LATE', 'ON_LEAVE'] as SessionAttendanceStatus[]
                                ).map((status) => (
                                  <button
                                    key={status}
                                    type="button"
                                    onClick={() =>
                                      setDraftStatuses((prev) => ({
                                        ...prev,
                                        [st.studentId]: status,
                                      }))
                                    }
                                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                                      chosen === status
                                        ? status === 'PRESENT'
                                          ? 'bg-[#14B8A6] text-white'
                                          : status === 'ABSENT'
                                          ? 'bg-[#DC5252] text-white'
                                          : status === 'LATE'
                                          ? 'bg-[#F59E0B] text-white'
                                          : 'bg-[#4F46E5] text-white'
                                        : 'text-slate-600 hover:text-[#312E81]'
                                    }`}
                                  >
                                    {status === 'ON_LEAVE' ? 'LEAVE' : status}
                                  </button>
                                ))}
                              </div>
                            </td>
                            <td className="px-5 py-3.5">
                              <input
                                type="text"
                                value={draftRemarks[st.studentId] || ''}
                                onChange={(e) =>
                                  setDraftRemarks((prev) => ({
                                    ...prev,
                                    [st.studentId]: e.target.value,
                                  }))
                                }
                                placeholder="Optional note..."
                                className="w-40 rounded-xl border border-indigo-100 px-3 py-1.5 text-xs focus:border-[#4F46E5] focus:outline-none"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="flex items-center justify-between border-t border-indigo-100 bg-[#EFF6FF]/60 px-6 py-4">
                  <p className="text-xs text-slate-600">
                    Click any student name to inspect their detailed attendance statistics.
                  </p>
                  <button
                    type="button"
                    disabled={savingAttendance || roster.length === 0}
                    onClick={handleSaveAttendance}
                    className="rounded-full bg-gradient-to-r from-[#4F46E5] to-[#8B5CF6] px-6 py-2.5 text-xs font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-60 transition-all cursor-pointer"
                  >
                    {savingAttendance ? 'Saving Records...' : 'Save Attendance Session'}
                  </button>
                </div>
              </div>

              {inspectedStudent && (
                <div className="attendease-card rounded-2xl p-6">
                  <div className="flex items-center justify-between border-b border-indigo-100 pb-3">
                    <div>
                      <h3 className="font-display text-base font-bold text-[#312E81]">
                        Individual Student Summary: {inspectedStudent.fullName} (
                        {inspectedStudent.usn})
                      </h3>
                      <p className="text-xs text-slate-500">{inspectedStudent.email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInspectedStudent(null)}
                      className="rounded-full border border-indigo-200 px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-[#EFF6FF] hover:text-[#312E81] cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-5 text-xs">
                    <div>
                      <p className="text-slate-500">Conducted</p>
                      <p className="mt-1 font-mono text-lg font-bold text-[#312E81] tabular-nums">
                        {inspectedStudent.totalConducted}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Attended</p>
                      <p className="mt-1 font-mono text-lg font-bold text-teal-700 tabular-nums">
                        {inspectedStudent.attended}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Absent</p>
                      <p className="mt-1 font-mono text-lg font-bold text-[#DC5252] tabular-nums">
                        {inspectedStudent.absent}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Approved Leave</p>
                      <p className="mt-1 font-mono text-lg font-bold text-[#4F46E5] tabular-nums">
                        {inspectedStudent.onLeave}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Percentage</p>
                      <p className="mt-1 font-mono text-lg font-bold text-[#312E81] tabular-nums">
                        {inspectedStudent.percentage.toFixed(2)}%
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'leaves' && (
            <div className="space-y-4">
              <div>
                <h1 className="font-display text-2xl font-bold text-[#312E81]">
                  Student Leave Approvals
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  Approving leave documents the absence without adding attended class credit.
                </p>
              </div>

              <div className="attendease-card divide-y divide-indigo-100/60 rounded-2xl">
                {leaves.length === 0 ? (
                  <p className="p-8 text-center text-sm text-slate-500">
                    No student leave requests found for your subjects.
                  </p>
                ) : (
                  leaves.map((l) => (
                    <div key={l.id} className="p-6 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs text-slate-600">
                          <span className="font-bold text-[#312E81] text-sm">
                            {l.studentName}
                          </span>
                          <span className="mx-2 font-mono text-slate-500">({l.usn})</span>
                          <span aria-hidden="true">·</span>
                          <span className="ml-2 font-semibold">{l.leaveType}</span>
                          <span aria-hidden="true" className="mx-2">
                            ·
                          </span>
                          <span className="font-mono">
                            {l.startDate} to {l.endDate}
                          </span>
                        </div>
                        <span
                          className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                            l.status === 'APPROVED'
                              ? 'bg-teal-50 text-teal-700'
                              : l.status === 'REJECTED'
                              ? 'bg-red-50 text-[#DC5252]'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {l.status}
                        </span>
                      </div>

                      <p className="text-sm text-slate-800">{l.reason}</p>
                      {l.documentName && (
                        <p className="text-xs text-slate-500">Attachment: {l.documentName}</p>
                      )}

                      {l.status === 'PENDING' && (
                        <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:items-center">
                          <input
                            type="text"
                            value={reviewNotes[l.id] || ''}
                            onChange={(e) =>
                              setReviewNotes((prev) => ({ ...prev, [l.id]: e.target.value }))
                            }
                            placeholder="Optional review remark..."
                            className="flex-1 rounded-xl border border-indigo-200 px-3 py-2 text-xs focus:border-[#4F46E5] focus:outline-none"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleLeaveAction(l.id, 'APPROVED')}
                              className="rounded-full bg-[#14B8A6] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-teal-600 cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleLeaveAction(l.id, 'REJECTED')}
                              className="rounded-full bg-[#DC5252] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-red-600 cursor-pointer"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'reports' && (
            <div className="space-y-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <h1 className="font-display text-2xl font-bold text-[#312E81]">
                    Subject-Wise Attendance Reports &amp; Shortage Identification
                  </h1>
                  <p className="mt-1 text-sm text-slate-600">
                    {activeSubject
                      ? `${activeSubject.code} — ${activeSubject.name} (${roster.length} students, ${lowAttendanceRoster.length} below 75%)`
                      : 'Select a subject'}
                  </p>
                </div>

                {activeSubject && (
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        downloadCsvReport(
                          `AttendEase_${activeSubject.code}_Report`,
                          ['USN', 'Name', 'Section', 'Conducted', 'Attended', 'Absent', 'Leave', 'Percentage'],
                          filteredRoster.map((r) => [
                            r.usn,
                            r.fullName,
                            r.section,
                            r.totalConducted,
                            r.attended,
                            r.absent,
                            r.onLeave,
                            `${r.percentage.toFixed(2)}%`,
                          ])
                        )
                      }
                      className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-white px-4 py-2 text-xs font-semibold text-[#312E81] shadow-xs hover:bg-[#EFF6FF] cursor-pointer"
                    >
                      <FileSpreadsheet className="h-4 w-4 text-[#4F46E5]" />
                      <span>Export CSV</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadPdfReport({
                          filename: `AttendEase_${activeSubject.code}_Report`,
                          title: `${activeSubject.code} — ${activeSubject.name}`,
                          subtitle: `Faculty: ${user?.fullName || ''}`,
                          columns: ['USN', 'Student Name', 'Sec', 'Conducted', 'Attended', 'Absent', 'Leave', 'Attendance %'],
                          rows: filteredRoster.map((r) => [
                            r.usn,
                            r.fullName,
                            r.section,
                            r.totalConducted,
                            r.attended,
                            r.absent,
                            r.onLeave,
                            `${r.percentage.toFixed(2)}%`,
                          ]),
                        })
                      }
                      className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95 cursor-pointer"
                    >
                      <Download className="h-4 w-4" />
                      <span>Download PDF</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {standingTabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStandingFilter(tab.id)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      standingFilter === tab.id
                        ? 'bg-[#4F46E5] text-white'
                        : 'border border-indigo-100 bg-white text-slate-600 hover:bg-[#EFF6FF] hover:text-[#312E81]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="attendease-card overflow-hidden rounded-2xl">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                  <thead className="border-b border-indigo-100 bg-[#EFF6FF]/70 text-slate-600">
                    <tr>
                      <th className="px-5 py-3 font-semibold">USN</th>
                      <th className="px-5 py-3 font-semibold">Student</th>
                      <th className="px-5 py-3 font-semibold text-right">Conducted</th>
                      <th className="px-5 py-3 font-semibold text-right">Attended</th>
                      <th className="px-5 py-3 font-semibold text-right">Absent</th>
                      <th className="px-5 py-3 font-semibold text-right">Attendance %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-indigo-100/60">
                    {filteredRoster.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                          No students match the selected standing filter.
                        </td>
                      </tr>
                    ) : (
                      filteredRoster.map((r) => (
                        <tr key={r.studentId} className="hover:bg-[#EFF6FF]/45">
                          <td className="px-5 py-3 font-mono font-semibold text-[#312E81]">
                            {r.usn}
                          </td>
                          <td className="px-5 py-3 font-medium text-[#312E81]">{r.fullName}</td>
                          <td className="px-5 py-3 text-right font-mono tabular-nums">
                            {r.totalConducted}
                          </td>
                          <td className="px-5 py-3 text-right font-mono text-teal-700 tabular-nums">
                            {r.attended}
                          </td>
                          <td className="px-5 py-3 text-right font-mono text-[#DC5252] tabular-nums">
                            {r.absent}
                          </td>
                          <td className="px-5 py-3 text-right font-mono font-bold tabular-nums">
                            <span
                              className={
                                r.percentage >= 85
                                  ? 'text-teal-700'
                                  : r.percentage >= 75
                                  ? 'text-amber-700'
                                  : 'text-[#DC5252]'
                              }
                            >
                              {r.percentage.toFixed(1)}%
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'announcements' && (
            <form
              onSubmit={handleSendAnnouncement}
              className="attendease-card max-w-2xl rounded-2xl p-6 space-y-4"
            >
              <h1 className="font-display text-xl font-bold text-[#312E81]">
                Post Subject Announcement
              </h1>
              <p className="text-sm text-slate-600">
                Notify all students enrolled in{' '}
                <strong>{activeSubject ? `${activeSubject.code} — ${activeSubject.name}` : ''}</strong>.
              </p>

              {annStatus && (
                <div className="rounded-xl border border-[#14B8A6]/30 bg-teal-50 p-3 text-xs font-medium text-teal-800">
                  {annStatus}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700">Title</label>
                <input
                  type="text"
                  required
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="e.g., Extra Remedial Lecture Scheduled"
                  className="mt-1.5 w-full rounded-xl border border-indigo-200 px-3.5 py-2.5 text-sm focus:border-[#4F46E5] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Message</label>
                <textarea
                  required
                  rows={4}
                  value={annMessage}
                  onChange={(e) => setAnnMessage(e.target.value)}
                  placeholder="Enter announcement details..."
                  className="mt-1.5 w-full rounded-xl border border-indigo-200 px-3.5 py-2.5 text-sm focus:border-[#4F46E5] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="rounded-full bg-gradient-to-r from-[#4F46E5] to-[#8B5CF6] px-6 py-2.5 text-xs font-semibold text-white shadow-sm hover:opacity-95 transition-all cursor-pointer"
              >
                Send Announcement
              </button>
            </form>
          )}

          {activeTab === 'search' && <StudentSearchPanel />}
        </main>
      </div>
    </div>
  );
};
