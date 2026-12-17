import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  Check,
  Download,
  FileSpreadsheet,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Pencil,
  Plus,
  Search,
  Shield,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../../context/AuthContext';
import { AttendanceStatus, UserRole } from '../../types/attendease';
import { apiRequest } from '../../utils/api';
import { downloadCsvReport, downloadPdfReport } from '../../utils/exportReports';
import { StudentSearchPanel } from '../shared/StudentSearchPanel';

interface AdminOverviewData {
  counts: {
    students: number;
    faculty: number;
    subjects: number;
    departments: number;
    pendingLeaves: number;
    overallAttendancePct: number;
    totalRecords: number;
  };
  departments: Array<{
    dept: string;
    students: number;
    subjects: number;
    attendancePct: number;
  }>;
  subjectAnalytics: Array<{
    id: number;
    code: string;
    name: string;
    department: string;
    semester: number;
    totalConducted: number;
    attended: number;
    absent: number;
    percentage: number;
    statusBand?: AttendanceStatus;
  }>;
  dailyReport: Array<{
    date: string;
    conducted: number;
    attended: number;
    absent: number;
    percentage: number;
  }>;
  monthlyReport: Array<{
    month: string;
    conducted: number;
    attended: number;
    absent: number;
    percentage: number;
  }>;
  studentPerformance: Array<{
    studentId: number;
    userId: number;
    fullName: string;
    email: string;
    isActive: boolean;
    usn: string;
    department: string;
    semester: number;
    section: string;
    totalConducted: number;
    attended: number;
    absent: number;
    percentage: number;
    statusBand?: AttendanceStatus;
  }>;
}

interface AdminFacultyItem {
  id: number;
  userId: number;
  fullName: string;
  email: string;
  employeeCode: string;
  department: string;
  designation: string;
}

interface AdminSubjectItem {
  id: number;
  code: string;
  name: string;
  department: string;
  semester: number;
  credits: number;
  facultyId?: number | null;
  facultyName: string;
}

interface AdminUserItem {
  id: number;
  email: string;
  fullName: string;
  role: UserRole;
  isActive: boolean;
}

const NAV_ITEMS = [
  { id: 'overview', label: 'Institutional Overview', icon: LayoutDashboard },
  { id: 'search', label: 'Student Search', icon: Search },
  { id: 'people', label: 'Students & Faculty', icon: Users },
  { id: 'subjects', label: 'Subjects & Curriculum', icon: BookOpen },
  { id: 'reports', label: 'Reports & Analytics', icon: BarChart3 },
  { id: 'roles', label: 'Roles & Reminders', icon: Shield },
];

const DEPARTMENTS = [
  'Computer Science & Engineering',
  'Electronics & Communication',
  'Information Science & Engineering',
  'Mechanical Engineering',
];

export const AdminPortal: React.FC = () => {
  const { user, token, logout } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [facultyList, setFacultyList] = useState<AdminFacultyItem[]>([]);
  const [subjectList, setSubjectList] = useState<AdminSubjectItem[]>([]);
  const [userList, setUserList] = useState<AdminUserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [portalError, setPortalError] = useState<string | null>(null);
  const [studentSearch, setStudentSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState('');
  const [semesterFilter, setSemesterFilter] = useState('');
  const [shortageOnlyFilter, setShortageOnlyFilter] = useState(false);
  const [searchPresetQuery, setSearchPresetQuery] = useState('');
  const [reportView, setReportView] = useState<'daily' | 'monthly' | 'subjects' | 'students'>(
    'daily'
  );

  // Add Faculty form
  const [facName, setFacName] = useState('');
  const [facEmail, setFacEmail] = useState('');
  const [facPassword, setFacPassword] = useState('');
  const [facCode, setFacCode] = useState('');
  const [facDept, setFacDept] = useState(DEPARTMENTS[0]);
  const [facDesig, setFacDesig] = useState('Assistant Professor');
  const [facMessage, setFacMessage] = useState<string | null>(null);

  // Add Subject form
  const [subCode, setSubCode] = useState('');
  const [subName, setSubName] = useState('');
  const [subDept, setSubDept] = useState(DEPARTMENTS[0]);
  const [subSem, setSubSem] = useState('5');
  const [subFacId, setSubFacId] = useState('');
  const [subMessage, setSubMessage] = useState<string | null>(null);

  // Edit Subject state
  const [editingSubject, setEditingSubject] = useState<AdminSubjectItem | null>(null);
  const [editSubCode, setEditSubCode] = useState('');
  const [editSubName, setEditSubName] = useState('');
  const [editSubDept, setEditSubDept] = useState(DEPARTMENTS[0]);
  const [editSubSem, setEditSubSem] = useState('5');
  const [editSubCredits, setEditSubCredits] = useState('4');
  const [editSubFacId, setEditSubFacId] = useState('');
  const [savingEditSubject, setSavingEditSubject] = useState(false);

  // Edit Student Branch/Semester state
  const [editingStudentId, setEditingStudentId] = useState<number | null>(null);
  const [editStDept, setEditStDept] = useState(DEPARTMENTS[0]);
  const [editStSem, setEditStSem] = useState('5');
  const [editStSec, setEditStSec] = useState('A');
  const [savingEditStudent, setSavingEditStudent] = useState(false);
  const [studentEditMessage, setStudentEditMessage] = useState<string | null>(null);

  // Academic reminder form
  const [remTitle, setRemTitle] = useState('');
  const [remBody, setRemBody] = useState('');
  const [remTarget, setRemTarget] = useState<'STUDENT' | 'FACULTY' | 'ALL'>('STUDENT');
  const [remStatus, setRemStatus] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!token) return;
    try {
      const [ov, fac, sub, usr] = await Promise.all([
        apiRequest<AdminOverviewData>('/api/admin/overview', { token }),
        apiRequest<{ faculty: AdminFacultyItem[] }>('/api/admin/faculty', { token }),
        apiRequest<{ subjects: AdminSubjectItem[] }>('/api/admin/subjects', { token }),
        apiRequest<{ users: AdminUserItem[] }>('/api/admin/users', { token }),
      ]);
      setOverview(ov);
      setFacultyList(fac.faculty);
      setSubjectList(sub.subjects);
      setUserList(usr.users);
      setPortalError(null);
      if (fac.faculty.length > 0) {
        setSubFacId((prev) => prev || String(fac.faculty[0].id));
      }
    } catch (err) {
      setPortalError(err instanceof Error ? err.message : 'Unable to load admin dashboard.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAddFaculty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setFacMessage(null);
    try {
      await apiRequest('/api/admin/faculty', {
        method: 'POST',
        token,
        body: {
          fullName: facName,
          email: facEmail,
          password: facPassword,
          employeeCode: facCode,
          department: facDept,
          designation: facDesig,
        },
      });
      setFacName('');
      setFacEmail('');
      setFacPassword('');
      setFacCode('');
      setFacMessage('Faculty account created and ready for login.');
      await loadAll();
    } catch (err) {
      setFacMessage(err instanceof Error ? err.message : 'Unable to add faculty.');
    }
  };

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSubMessage(null);
    try {
      await apiRequest('/api/admin/subjects', {
        method: 'POST',
        token,
        body: {
          code: subCode,
          name: subName,
          department: subDept,
          semester: Number(subSem),
          facultyId: subFacId ? Number(subFacId) : null,
        },
      });
      setSubCode('');
      setSubName('');
      setSubMessage('Subject created and enrolled matching semester students.');
      await loadAll();
    } catch (err) {
      setSubMessage(err instanceof Error ? err.message : 'Unable to create subject.');
    }
  };

  const startEditSubject = (sub: AdminSubjectItem) => {
    setEditingSubject(sub);
    setEditSubCode(sub.code);
    setEditSubName(sub.name);
    setEditSubDept(sub.department);
    setEditSubSem(String(sub.semester));
    setEditSubCredits(String(sub.credits || 4));
    const matchedFac =
      sub.facultyId ??
      facultyList.find((f) => f.fullName === sub.facultyName)?.id ??
      null;
    setEditSubFacId(matchedFac ? String(matchedFac) : '');
  };

  const handleSaveSubjectEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !editingSubject) return;
    setSavingEditSubject(true);
    setPortalError(null);
    try {
      await apiRequest(`/api/admin/subjects/${editingSubject.id}`, {
        method: 'PATCH',
        token,
        body: {
          code: editSubCode,
          name: editSubName,
          department: editSubDept,
          semester: Number(editSubSem),
          credits: Number(editSubCredits),
          facultyId: editSubFacId ? Number(editSubFacId) : null,
        },
      });
      setSubMessage(`Updated ${editSubCode.toUpperCase()} and synchronized enrollments.`);
      setEditingSubject(null);
      await loadAll();
    } catch (err) {
      setPortalError(err instanceof Error ? err.message : 'Unable to update subject.');
    } finally {
      setSavingEditSubject(false);
    }
  };

  const startEditStudent = (st: AdminOverviewData['studentPerformance'][number]) => {
    setEditingStudentId(st.studentId);
    setEditStDept(st.department);
    setEditStSem(String(st.semester));
    setEditStSec(st.section);
  };

  const handleSaveStudentEdit = async (studentId: number, usn: string) => {
    if (!token) return;
    setSavingEditStudent(true);
    setPortalError(null);
    setStudentEditMessage(null);
    try {
      await apiRequest(`/api/admin/students/${studentId}`, {
        method: 'PATCH',
        token,
        body: {
          department: editStDept,
          semester: Number(editStSem),
          section: editStSec,
        },
      });
      setEditingStudentId(null);
      setStudentEditMessage(`Updated ${usn} to ${editStDept}, Semester ${editStSem} (Sec ${editStSec}).`);
      await loadAll();
    } catch (err) {
      setPortalError(err instanceof Error ? err.message : 'Failed to update student record.');
    } finally {
      setSavingEditStudent(false);
    }
  };

  const handleDeleteSubject = async (id: number) => {
    if (!token) return;
    setPortalError(null);
    try {
      await apiRequest(`/api/admin/subjects/${id}`, { method: 'DELETE', token });
      await loadAll();
    } catch (err) {
      setPortalError(err instanceof Error ? err.message : 'Unable to delete subject.');
    }
  };

  const handleRoleChange = async (userId: number, role: UserRole) => {
    if (!token) return;
    setPortalError(null);
    try {
      await apiRequest(`/api/admin/users/${userId}/role`, {
        method: 'PATCH',
        token,
        body: { role },
      });
      await loadAll();
    } catch (err) {
      setPortalError(err instanceof Error ? err.message : 'Failed to update user role.');
    }
  };

  const handleToggleActive = async (userId: number, current: boolean) => {
    if (!token) return;
    setPortalError(null);
    try {
      await apiRequest(`/api/admin/users/${userId}/role`, {
        method: 'PATCH',
        token,
        body: { isActive: !current },
      });
      await loadAll();
    } catch (err) {
      setPortalError(err instanceof Error ? err.message : 'Failed to update account status.');
    }
  };

  const handleSendReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setPortalError(null);
    try {
      const res = await apiRequest<{ sentCount: number }>('/api/admin/reminders', {
        method: 'POST',
        token,
        body: { title: remTitle, message: remBody, targetRole: remTarget },
      });
      setRemTitle('');
      setRemBody('');
      setRemStatus(`Academic reminder sent to ${res.sentCount} accounts.`);
    } catch (err) {
      setPortalError(err instanceof Error ? err.message : 'Unable to send academic reminder.');
    }
  };

  const filteredStudents = (overview?.studentPerformance || []).filter((s) => {
    if (branchFilter && s.department !== branchFilter) return false;
    if (semesterFilter && s.semester !== Number(semesterFilter)) return false;
    if (
      shortageOnlyFilter &&
      !(s.totalConducted > 0 && (s.statusBand === AttendanceStatus.SHORTAGE || s.percentage < 75))
    ) {
      return false;
    }
    const q = studentSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      s.fullName.toLowerCase().includes(q) ||
      s.usn.toLowerCase().includes(q) ||
      s.department.toLowerCase().includes(q)
    );
  });

  return (
    <div className="attendease-canvas flex min-h-screen text-[#312E81]">
      {/* Desktop Indigo Gradient Sidebar */}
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
                  className={`group flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-white ${
                    active
                      ? 'bg-[#4F46E5] text-white shadow-md shadow-[#1E1B4B]/40'
                      : 'text-indigo-100/85 hover:bg-white/10 hover:text-white hover:translate-x-0.5'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-white/10 p-4">
          <div className="mb-3 rounded-xl bg-white/5 px-3 py-2.5">
            <p className="truncate text-sm font-semibold text-white">{user?.fullName}</p>
            <p className="text-xs text-indigo-200">Administrator Console</p>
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
                      className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                        activeTab === item.id ? 'bg-[#4F46E5] text-white' : 'text-indigo-100/85 hover:bg-white/10'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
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
              <span>Admin Desk</span>
              <span className="mx-2">/</span>
              <span className="font-semibold text-[#312E81]">
                {NAV_ITEMS.find((n) => n.id === activeTab)?.label}
              </span>
            </div>
          </div>
          <span className="rounded-full bg-[#EFF6FF] px-3 py-1 font-mono text-xs font-semibold text-[#4F46E5]">
            {user?.adminProfile?.adminCode || 'ADM-2026'}
          </span>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-8 space-y-6">
          {portalError && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-[#DC5252]">
              {portalError}
            </div>
          )}
          {loading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-28 animate-pulse rounded-2xl bg-white/80" />
              ))}
            </div>
          ) : null}

          {activeTab === 'overview' && overview && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="attendease-card rounded-2xl p-5 transition-transform duration-200 hover:-translate-y-0.5">
                  <p className="text-xs font-medium text-slate-500">Registered Students</p>
                  <p className="mt-2 font-mono text-3xl font-bold text-[#4F46E5] tabular-nums">
                    {overview.counts.students}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Across {overview.counts.departments} departments
                  </p>
                </div>
                <div className="attendease-card rounded-2xl p-5 transition-transform duration-200 hover:-translate-y-0.5">
                  <p className="text-xs font-medium text-slate-500">Faculty Members</p>
                  <p className="mt-2 font-mono text-3xl font-bold text-[#8B5CF6] tabular-nums">
                    {overview.counts.faculty}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Managing {overview.counts.subjects} active courses
                  </p>
                </div>
                <div className="attendease-card rounded-2xl p-5 transition-transform duration-200 hover:-translate-y-0.5">
                  <p className="text-xs font-medium text-slate-500">Institutional Attendance</p>
                  <p className="mt-2 font-mono text-3xl font-bold text-[#14B8A6] tabular-nums">
                    {overview.counts.overallAttendancePct.toFixed(1)}%
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {overview.counts.totalRecords} total session logs
                  </p>
                </div>
                <div className="attendease-card rounded-2xl p-5 transition-transform duration-200 hover:-translate-y-0.5">
                  <p className="text-xs font-medium text-slate-500">Pending Leave Requests</p>
                  <p className="mt-2 font-mono text-3xl font-bold text-[#F59E0B] tabular-nums">
                    {overview.counts.pendingLeaves}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">Awaiting review</p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="attendease-card rounded-2xl p-6 lg:col-span-7">
                  <h2 className="font-display text-base font-bold text-[#312E81]">
                    Daily Attendance Trend (Recent Sessions)
                  </h2>
                  <div className="mt-4 h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={overview.dailyReport}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                        <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} />
                        <Tooltip formatter={(v) => `${v ?? 0}%`} />
                        <Area
                          type="monotone"
                          dataKey="percentage"
                          name="Daily Attendance %"
                          stroke="#4F46E5"
                          fill="#EFF6FF"
                          strokeWidth={2.5}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="attendease-card rounded-2xl p-6 lg:col-span-5">
                  <h2 className="font-display text-base font-bold text-[#312E81]">
                    Department Compliance
                  </h2>
                  <div className="mt-4 divide-y divide-indigo-100/60">
                    {overview.departments.map((d) => (
                      <div key={d.dept} className="py-3.5 first:pt-0 last:pb-0">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#312E81]">{d.dept}</span>
                          <span className="font-mono font-bold text-[#4F46E5] tabular-nums">
                            {d.attendancePct.toFixed(1)}%
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500">
                          {d.students} students · {d.subjects} subjects
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          {activeTab === 'people' && overview && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Student Performance + Branch/Semester Management */}
              <div className="attendease-card overflow-hidden rounded-2xl lg:col-span-8">
                <div className="space-y-3 border-b border-indigo-100 p-5">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                      <h2 className="font-display text-base font-bold text-[#312E81]">
                        Student Directory, Branches &amp; Semesters
                      </h2>
                      <p className="text-xs text-slate-500">
                        Filter by branch/semester or update a student&apos;s branch, semester, and
                        section
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShortageOnlyFilter((v) => !v)}
                      className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer self-start sm:self-auto ${
                        shortageOnlyFilter
                          ? 'border-[#DC5252] bg-rose-50 text-[#DC5252]'
                          : 'border-indigo-200 bg-white text-slate-600 hover:bg-[#EFF6FF]'
                      }`}
                    >
                      {shortageOnlyFilter ? 'Shortage (<75%)' : 'All Standing'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <input
                      type="text"
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                      placeholder="Filter by USN or name..."
                      className="rounded-xl border border-indigo-100 px-3 py-1.5 text-xs focus:border-[#4F46E5] focus:outline-none"
                    />
                    <select
                      value={branchFilter}
                      onChange={(e) => setBranchFilter(e.target.value)}
                      className="rounded-xl border border-indigo-100 bg-white px-3 py-1.5 text-xs text-[#312E81] focus:border-[#4F46E5] focus:outline-none"
                    >
                      <option value="">All Branches</option>
                      {DEPARTMENTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    <select
                      value={semesterFilter}
                      onChange={(e) => setSemesterFilter(e.target.value)}
                      className="rounded-xl border border-indigo-100 bg-white px-3 py-1.5 text-xs text-[#312E81] focus:border-[#4F46E5] focus:outline-none"
                    >
                      <option value="">All Semesters</option>
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                        <option key={sem} value={String(sem)}>
                          Semester {sem}
                        </option>
                      ))}
                    </select>
                  </div>
                  {studentEditMessage && (
                    <p className="rounded-xl border border-[#14B8A6]/30 bg-teal-50 px-3 py-2 text-xs font-medium text-teal-800">
                      {studentEditMessage}
                    </p>
                  )}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-indigo-100 bg-[#EFF6FF]/70 text-slate-600">
                      <tr>
                        <th className="px-5 py-3 font-semibold">USN</th>
                        <th className="px-5 py-3 font-semibold">Student</th>
                        <th className="px-5 py-3 font-semibold">Branch / Semester</th>
                        <th className="px-5 py-3 font-semibold text-right">Attendance %</th>
                        <th className="px-5 py-3 font-semibold text-right">Edit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-indigo-100/60">
                      {filteredStudents.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-5 py-8 text-center text-slate-500">
                            No students match the selected branch, semester, or search filter.
                          </td>
                        </tr>
                      ) : (
                        filteredStudents.map((st) => {
                          const isEditing = editingStudentId === st.studentId;
                          return (
                            <tr key={st.studentId} className="hover:bg-[#EFF6FF]/45">
                              <td className="px-5 py-3 font-mono font-semibold text-[#312E81]">
                                {st.usn}
                              </td>
                              <td className="px-5 py-3">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSearchPresetQuery(st.usn);
                                    setActiveTab('search');
                                  }}
                                  className="text-left font-semibold text-[#312E81] hover:text-[#4F46E5] hover:underline cursor-pointer"
                                >
                                  {st.fullName}
                                </button>
                                <p className="text-[11px] text-slate-500">{st.email}</p>
                              </td>
                              <td className="px-5 py-3 text-slate-600">
                                {isEditing ? (
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <select
                                      value={editStDept}
                                      onChange={(e) => setEditStDept(e.target.value)}
                                      className="rounded-lg border border-indigo-200 bg-white px-2 py-1 text-[11px]"
                                    >
                                      {DEPARTMENTS.map((d) => (
                                        <option key={d} value={d}>
                                          {d}
                                        </option>
                                      ))}
                                    </select>
                                    <select
                                      value={editStSem}
                                      onChange={(e) => setEditStSem(e.target.value)}
                                      className="rounded-lg border border-indigo-200 bg-white px-2 py-1 text-[11px]"
                                    >
                                      {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                                        <option key={sem} value={String(sem)}>
                                          Sem {sem}
                                        </option>
                                      ))}
                                    </select>
                                    <select
                                      value={editStSec}
                                      onChange={(e) => setEditStSec(e.target.value)}
                                      className="rounded-lg border border-indigo-200 bg-white px-2 py-1 text-[11px]"
                                    >
                                      {['A', 'B', 'C'].map((sec) => (
                                        <option key={sec} value={sec}>
                                          Sec {sec}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                ) : (
                                  <span>
                                    {st.department} · Sem {st.semester} ({st.section})
                                  </span>
                                )}
                              </td>
                              <td className="px-5 py-3 text-right font-mono font-bold tabular-nums">
                                <span
                                  className={
                                    st.percentage >= 85
                                      ? 'text-teal-700'
                                      : st.percentage >= 75
                                      ? 'text-amber-700'
                                      : 'text-[#DC5252]'
                                  }
                                >
                                  {st.percentage.toFixed(1)}%
                                </span>
                                {st.totalConducted > 0 && st.percentage < 75 && (
                                  <span className="ml-2 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 font-sans text-[10px] font-semibold text-[#DC5252]">
                                    Shortage
                                  </span>
                                )}
                              </td>
                              <td className="px-5 py-3 text-right">
                                {isEditing ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={savingEditStudent}
                                      onClick={() => handleSaveStudentEdit(st.studentId, st.usn)}
                                      aria-label={`Save ${st.usn}`}
                                      className="rounded-lg bg-[#14B8A6] p-1.5 text-white hover:bg-teal-600 cursor-pointer"
                                    >
                                      <Check className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingStudentId(null)}
                                      aria-label="Cancel edit"
                                      className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => startEditStudent(st)}
                                    aria-label={`Edit branch/semester for ${st.usn}`}
                                    className="rounded-lg p-1.5 text-slate-400 hover:bg-[#EFF6FF] hover:text-[#4F46E5] cursor-pointer"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Add Faculty & Faculty Directory */}
              <div className="space-y-6 lg:col-span-4">
                <form
                  onSubmit={handleAddFaculty}
                  className="attendease-card rounded-2xl p-5 space-y-3"
                >
                  <div className="flex items-center gap-2">
                    <Plus className="h-4 w-4 text-[#4F46E5]" />
                    <h3 className="font-display text-sm font-bold text-[#312E81]">
                      Register Faculty Member
                    </h3>
                  </div>

                  {facMessage && (
                    <p className="rounded-xl bg-[#EFF6FF] p-2.5 text-xs text-[#312E81]">
                      {facMessage}
                    </p>
                  )}

                  <input
                    type="text"
                    required
                    value={facName}
                    onChange={(e) => setFacName(e.target.value)}
                    placeholder="Full Name (e.g., Dr. Kavita Rao)"
                    className="w-full rounded-xl border border-indigo-200 px-3 py-2 text-xs focus:border-[#4F46E5] focus:outline-none"
                  />
                  <input
                    type="email"
                    required
                    value={facEmail}
                    onChange={(e) => setFacEmail(e.target.value)}
                    placeholder="College Email"
                    className="w-full rounded-xl border border-indigo-200 px-3 py-2 text-xs focus:border-[#4F46E5] focus:outline-none"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={facPassword}
                    onChange={(e) => setFacPassword(e.target.value)}
                    placeholder="Initial Password (min 6 chars)"
                    className="w-full rounded-xl border border-indigo-200 px-3 py-2 text-xs focus:border-[#4F46E5] focus:outline-none"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      value={facCode}
                      onChange={(e) => setFacCode(e.target.value)}
                      placeholder="Emp Code (FAC-109)"
                      className="rounded-xl border border-indigo-200 px-3 py-2 text-xs uppercase focus:border-[#4F46E5] focus:outline-none"
                    />
                    <input
                      type="text"
                      required
                      value={facDesig}
                      onChange={(e) => setFacDesig(e.target.value)}
                      placeholder="Designation"
                      className="rounded-xl border border-indigo-200 px-3 py-2 text-xs focus:border-[#4F46E5] focus:outline-none"
                    />
                  </div>
                  <select
                    value={facDept}
                    onChange={(e) => setFacDept(e.target.value)}
                    className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs focus:border-[#4F46E5] focus:outline-none"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="w-full rounded-full bg-gradient-to-r from-[#4F46E5] to-[#8B5CF6] py-2.5 text-xs font-semibold text-white shadow-sm hover:opacity-95 transition-all cursor-pointer"
                  >
                    Add Faculty
                  </button>
                </form>

                <div className="attendease-card rounded-2xl p-5">
                  <h3 className="font-display text-sm font-bold text-[#312E81]">
                    Faculty Directory ({facultyList.length})
                  </h3>
                  <div className="mt-3 divide-y divide-indigo-100/60">
                    {facultyList.map((f) => (
                      <div key={f.id} className="py-2.5 text-xs">
                        <p className="font-semibold text-[#312E81]">{f.fullName}</p>
                        <p className="text-slate-500">
                          {f.employeeCode} · {f.designation}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'subjects' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-4">
                <form
                  onSubmit={handleAddSubject}
                  className="attendease-card rounded-2xl p-6 space-y-3"
                >
                  <h2 className="font-display text-base font-bold text-[#312E81]">
                    Create &amp; Assign Subject
                  </h2>
                  {subMessage && (
                    <p className="rounded-xl bg-[#EFF6FF] p-2.5 text-xs text-[#312E81]">
                      {subMessage}
                    </p>
                  )}
                  <input
                    type="text"
                    required
                    value={subCode}
                    onChange={(e) => setSubCode(e.target.value)}
                    placeholder="Subject Code (e.g., CS506)"
                    className="w-full rounded-xl border border-indigo-200 px-3 py-2 text-xs uppercase focus:border-[#4F46E5] focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    value={subName}
                    onChange={(e) => setSubName(e.target.value)}
                    placeholder="Subject Name"
                    className="w-full rounded-xl border border-indigo-200 px-3 py-2 text-xs focus:border-[#4F46E5] focus:outline-none"
                  />
                  <select
                    value={subDept}
                    onChange={(e) => setSubDept(e.target.value)}
                    className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs focus:border-[#4F46E5] focus:outline-none"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={subSem}
                      onChange={(e) => setSubSem(e.target.value)}
                      className="rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs focus:border-[#4F46E5] focus:outline-none"
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                        <option key={s} value={String(s)}>
                          Semester {s}
                        </option>
                      ))}
                    </select>
                    <select
                      value={subFacId}
                      onChange={(e) => setSubFacId(e.target.value)}
                      className="rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs focus:border-[#4F46E5] focus:outline-none"
                    >
                      {facultyList.map((f) => (
                        <option key={f.id} value={String(f.id)}>
                          {f.fullName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="submit"
                    className="w-full rounded-full bg-gradient-to-r from-[#4F46E5] to-[#8B5CF6] py-2.5 text-xs font-semibold text-white shadow-sm hover:opacity-95 transition-all cursor-pointer"
                  >
                    Create Subject &amp; Auto-Enroll
                  </button>
                </form>

                {editingSubject && (
                  <form
                    onSubmit={handleSaveSubjectEdit}
                    className="attendease-card rounded-2xl border border-[#8B5CF6]/30 bg-gradient-to-br from-white to-[#EDE9FE]/40 p-6 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-sm font-bold text-[#312E81]">
                        Edit / Reassign: {editingSubject.code}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setEditingSubject(null)}
                        className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <input
                      type="text"
                      required
                      value={editSubCode}
                      onChange={(e) => setEditSubCode(e.target.value)}
                      placeholder="Subject Code"
                      className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs uppercase focus:border-[#4F46E5] focus:outline-none"
                    />
                    <input
                      type="text"
                      required
                      value={editSubName}
                      onChange={(e) => setEditSubName(e.target.value)}
                      placeholder="Subject Name"
                      className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs focus:border-[#4F46E5] focus:outline-none"
                    />
                    <select
                      value={editSubDept}
                      onChange={(e) => setEditSubDept(e.target.value)}
                      className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs focus:border-[#4F46E5] focus:outline-none"
                    >
                      {DEPARTMENTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={editSubSem}
                        onChange={(e) => setEditSubSem(e.target.value)}
                        className="rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs focus:border-[#4F46E5] focus:outline-none"
                      >
                        {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                          <option key={s} value={String(s)}>
                            Semester {s}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={editSubCredits}
                        onChange={(e) => setEditSubCredits(e.target.value)}
                        aria-label="Credits"
                        className="rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs font-mono focus:border-[#4F46E5] focus:outline-none"
                      />
                    </div>
                    <select
                      value={editSubFacId}
                      onChange={(e) => setEditSubFacId(e.target.value)}
                      className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs focus:border-[#4F46E5] focus:outline-none"
                    >
                      <option value="">Unassigned</option>
                      {facultyList.map((f) => (
                        <option key={f.id} value={String(f.id)}>
                          {f.fullName}
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      disabled={savingEditSubject}
                      className="w-full rounded-full bg-[#8B5CF6] py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#7C3AED] disabled:opacity-60 transition-all cursor-pointer"
                    >
                      {savingEditSubject ? 'Saving Changes...' : 'Save Subject Changes'}
                    </button>
                  </form>
                )}
              </div>

              <div className="attendease-card overflow-hidden rounded-2xl lg:col-span-8">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                  <thead className="border-b border-indigo-100 bg-[#EFF6FF]/70 text-slate-600">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Code</th>
                      <th className="px-5 py-3 font-semibold">Course Name</th>
                      <th className="px-5 py-3 font-semibold">Dept / Sem</th>
                      <th className="px-5 py-3 font-semibold">Faculty</th>
                      <th className="px-5 py-3 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-indigo-100/60">
                    {subjectList.map((s) => (
                      <tr key={s.id} className="hover:bg-[#EFF6FF]/45">
                        <td className="px-5 py-3 font-mono font-semibold text-[#312E81]">
                          {s.code}
                        </td>
                        <td className="px-5 py-3 font-medium text-[#312E81]">{s.name}</td>
                        <td className="px-5 py-3 text-slate-600">
                          {s.department} · Sem {s.semester}
                        </td>
                        <td className="px-5 py-3 text-slate-700">{s.facultyName}</td>
                        <td className="px-5 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => startEditSubject(s)}
                              aria-label={`Edit ${s.code}`}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-[#EFF6FF] hover:text-[#4F46E5] cursor-pointer"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSubject(s.id)}
                              aria-label={`Delete ${s.code}`}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-[#DC5252] cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'reports' && overview && (
            <div className="space-y-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="inline-flex flex-wrap gap-1 rounded-2xl bg-[#EFF6FF] p-1 self-start">
                  {(
                    [
                      ['daily', 'Daily Report'],
                      ['monthly', 'Monthly Report'],
                      ['subjects', 'Subject Analytics'],
                      ['students', 'Student Performance'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setReportView(id)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                        reportView === id
                          ? 'bg-[#4F46E5] text-white shadow-sm'
                          : 'text-[#312E81]/80 hover:text-[#312E81]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (reportView === 'daily') {
                        downloadCsvReport(
                          'AttendEase_Daily_Report',
                          ['Date', 'Conducted', 'Attended', 'Absent', 'Attendance %'],
                          overview.dailyReport.map((d) => [
                            d.date,
                            d.conducted,
                            d.attended,
                            d.absent,
                            `${d.percentage.toFixed(2)}%`,
                          ])
                        );
                      } else if (reportView === 'monthly') {
                        downloadCsvReport(
                          'AttendEase_Monthly_Report',
                          ['Month', 'Conducted', 'Attended', 'Absent', 'Attendance %'],
                          overview.monthlyReport.map((m) => [
                            m.month,
                            m.conducted,
                            m.attended,
                            m.absent,
                            `${m.percentage.toFixed(2)}%`,
                          ])
                        );
                      } else if (reportView === 'subjects') {
                        downloadCsvReport(
                          'AttendEase_Subject_Analytics',
                          ['Code', 'Name', 'Department', 'Conducted', 'Attended', 'Attendance %'],
                          overview.subjectAnalytics.map((s) => [
                            s.code,
                            s.name,
                            s.department,
                            s.totalConducted,
                            s.attended,
                            `${s.percentage.toFixed(2)}%`,
                          ])
                        );
                      } else {
                        downloadCsvReport(
                          'AttendEase_Student_Performance',
                          ['USN', 'Name', 'Department', 'Sem', 'Conducted', 'Attended', 'Attendance %'],
                          overview.studentPerformance.map((st) => [
                            st.usn,
                            st.fullName,
                            st.department,
                            st.semester,
                            st.totalConducted,
                            st.attended,
                            `${st.percentage.toFixed(2)}%`,
                          ])
                        );
                      }
                    }}
                    className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-white px-4 py-2 text-xs font-semibold text-[#312E81] shadow-xs hover:bg-[#EFF6FF] cursor-pointer"
                  >
                    <FileSpreadsheet className="h-4 w-4 text-[#4F46E5]" />
                    <span>Export CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (reportView === 'subjects') {
                        downloadPdfReport({
                          filename: 'AttendEase_Subject_Analytics',
                          title: 'Subject-Wise Institutional Report',
                          subtitle: `${overview.subjectAnalytics.length} Active Courses`,
                          columns: ['Code', 'Subject Name', 'Department', 'Conducted', 'Attended', 'Attendance %'],
                          rows: overview.subjectAnalytics.map((s) => [
                            s.code,
                            s.name,
                            s.department,
                            s.totalConducted,
                            s.attended,
                            `${s.percentage.toFixed(2)}%`,
                          ]),
                        });
                      } else if (reportView === 'students') {
                        downloadPdfReport({
                          filename: 'AttendEase_Student_Performance',
                          title: 'Student Performance Summary',
                          subtitle: `${overview.studentPerformance.length} Enrolled Students`,
                          columns: ['USN', 'Student Name', 'Department', 'Sem', 'Conducted', 'Attended', 'Attendance %'],
                          rows: overview.studentPerformance.map((st) => [
                            st.usn,
                            st.fullName,
                            st.department,
                            st.semester,
                            st.totalConducted,
                            st.attended,
                            `${st.percentage.toFixed(2)}%`,
                          ]),
                        });
                      } else {
                        const rows =
                          reportView === 'daily'
                            ? overview.dailyReport.map((d) => [
                                d.date,
                                d.conducted,
                                d.attended,
                                d.absent,
                                `${d.percentage.toFixed(2)}%`,
                              ])
                            : overview.monthlyReport.map((m) => [
                                m.month,
                                m.conducted,
                                m.attended,
                                m.absent,
                                `${m.percentage.toFixed(2)}%`,
                              ]);
                        downloadPdfReport({
                          filename: `AttendEase_${reportView}_Report`,
                          title: `${reportView === 'daily' ? 'Daily' : 'Monthly'} Attendance Report`,
                          subtitle: 'Institutional Summary',
                          columns: ['Period', 'Conducted', 'Attended', 'Absent', 'Attendance %'],
                          rows,
                        });
                      }
                    }}
                    className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95 cursor-pointer"
                  >
                    <Download className="h-4 w-4" />
                    <span>Download PDF</span>
                  </button>
                </div>
              </div>

              {reportView === 'subjects' && (
                <div className="attendease-card rounded-2xl p-6">
                  <h3 className="font-display text-base font-bold text-[#312E81]">
                    Subject-Wise Attendance Distribution
                  </h3>
                  <div className="mt-4 h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={overview.subjectAnalytics}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                        <XAxis dataKey="code" tick={{ fontSize: 12, fill: '#64748B' }} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748B' }} />
                        <Tooltip formatter={(v) => `${v ?? 0}%`} />
                        <Bar dataKey="percentage" name="Attendance %" fill="#8B5CF6" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              <div className="attendease-card overflow-hidden rounded-2xl">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                  <thead className="border-b border-indigo-100 bg-[#EFF6FF]/70 text-slate-600">
                    <tr>
                      <th className="px-5 py-3 font-semibold">
                        {reportView === 'daily'
                          ? 'Date'
                          : reportView === 'monthly'
                          ? 'Month'
                          : reportView === 'subjects'
                          ? 'Course'
                          : 'Student'}
                      </th>
                      <th className="px-5 py-3 font-semibold text-right">Conducted</th>
                      <th className="px-5 py-3 font-semibold text-right">Attended</th>
                      <th className="px-5 py-3 font-semibold text-right">Absent</th>
                      <th className="px-5 py-3 font-semibold text-right">Attendance %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-indigo-100/60">
                    {(reportView === 'daily'
                      ? overview.dailyReport.map((d) => ({
                          key: d.date,
                          label: d.date,
                          conducted: d.conducted,
                          attended: d.attended,
                          absent: d.absent,
                          pct: d.percentage,
                        }))
                      : reportView === 'monthly'
                      ? overview.monthlyReport.map((m) => ({
                          key: m.month,
                          label: m.month,
                          conducted: m.conducted,
                          attended: m.attended,
                          absent: m.absent,
                          pct: m.percentage,
                        }))
                      : reportView === 'subjects'
                      ? overview.subjectAnalytics.map((s) => ({
                          key: String(s.id),
                          label: `${s.code} · ${s.name}`,
                          conducted: s.totalConducted,
                          attended: s.attended,
                          absent: s.absent,
                          pct: s.percentage,
                        }))
                      : overview.studentPerformance.map((st) => ({
                          key: String(st.studentId),
                          label: `${st.usn} · ${st.fullName}`,
                          conducted: st.totalConducted,
                          attended: st.attended,
                          absent: st.absent,
                          pct: st.percentage,
                        }))
                    ).map((row) => (
                      <tr key={row.key} className="hover:bg-[#EFF6FF]/45">
                        <td className="px-5 py-3 font-medium text-[#312E81]">{row.label}</td>
                        <td className="px-5 py-3 text-right font-mono tabular-nums">
                          {row.conducted}
                        </td>
                        <td className="px-5 py-3 text-right font-mono text-teal-700 tabular-nums">
                          {row.attended}
                        </td>
                        <td className="px-5 py-3 text-right font-mono text-[#DC5252] tabular-nums">
                          {row.absent}
                        </td>
                        <td className="px-5 py-3 text-right font-mono font-bold text-[#312E81] tabular-nums">
                          {row.pct.toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'roles' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="attendease-card overflow-hidden rounded-2xl lg:col-span-8">
                <div className="border-b border-indigo-100 px-6 py-4">
                  <h2 className="font-display text-base font-bold text-[#312E81]">
                    User Role &amp; Access Management
                  </h2>
                </div>
                <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-indigo-100 bg-[#EFF6FF]/70 text-slate-600">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Name &amp; Email</th>
                      <th className="px-5 py-3 font-semibold">Role</th>
                      <th className="px-5 py-3 font-semibold text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-indigo-100/60">
                    {userList.map((u) => (
                      <tr key={u.id} className="hover:bg-[#EFF6FF]/45">
                        <td className="px-5 py-3">
                          <p className="font-semibold text-[#312E81]">{u.fullName}</p>
                          <p className="text-[11px] text-slate-500">{u.email}</p>
                        </td>
                        <td className="px-5 py-3">
                          <select
                            value={u.role}
                            onChange={(e) => handleRoleChange(u.id, e.target.value as UserRole)}
                            className="rounded-xl border border-indigo-200 bg-white px-2.5 py-1.5 text-xs font-medium focus:border-[#4F46E5] focus:outline-none"
                          >
                            <option value="STUDENT">STUDENT</option>
                            <option value="FACULTY">FACULTY</option>
                            <option value="ADMIN">ADMIN</option>
                          </select>
                        </td>
                        <td className="px-5 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleToggleActive(u.id, u.isActive)}
                            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                              u.isActive
                                ? 'border border-[#14B8A6]/30 bg-teal-50 text-teal-700'
                                : 'border border-[#DC5252]/30 bg-red-50 text-[#DC5252]'
                            }`}
                          >
                            {u.isActive ? 'Active' : 'Suspended'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
              </div>

              <form
                onSubmit={handleSendReminder}
                className="attendease-card rounded-2xl p-6 lg:col-span-4 space-y-4 self-start"
              >
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-[#8B5CF6]" />
                  <h2 className="font-display text-base font-bold text-[#312E81]">
                    Broadcast Academic Reminder
                  </h2>
                </div>
                {remStatus && (
                  <p className="rounded-xl border border-[#14B8A6]/30 bg-teal-50 p-2.5 text-xs text-teal-800">
                    {remStatus}
                  </p>
                )}
                <select
                  value={remTarget}
                  onChange={(e) => setRemTarget(e.target.value as 'STUDENT' | 'FACULTY' | 'ALL')}
                  className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs focus:border-[#4F46E5] focus:outline-none"
                >
                  <option value="STUDENT">All Students</option>
                  <option value="FACULTY">All Faculty</option>
                  <option value="ALL">Students &amp; Faculty</option>
                </select>
                <input
                  type="text"
                  required
                  value={remTitle}
                  onChange={(e) => setRemTitle(e.target.value)}
                  placeholder="Reminder Title"
                  className="w-full rounded-xl border border-indigo-200 px-3 py-2 text-xs focus:border-[#4F46E5] focus:outline-none"
                />
                <textarea
                  required
                  rows={3}
                  value={remBody}
                  onChange={(e) => setRemBody(e.target.value)}
                  placeholder="Academic notice details..."
                  className="w-full rounded-xl border border-indigo-200 px-3 py-2 text-xs focus:border-[#4F46E5] focus:outline-none"
                />
                <button
                  type="submit"
                  className="w-full rounded-full bg-gradient-to-r from-[#4F46E5] to-[#8B5CF6] py-2.5 text-xs font-semibold text-white shadow-sm hover:opacity-95 transition-all cursor-pointer"
                >
                  Send Reminder
                </button>
              </form>
            </div>
          )}

          {activeTab === 'search' && (
            <StudentSearchPanel initialQuery={searchPresetQuery} />
          )}
        </main>
      </div>
    </div>
  );
};
