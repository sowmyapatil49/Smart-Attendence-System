import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  Bell,
  BookOpen,
  Calculator,
  Calendar,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  UserCircle,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { NotificationItem, StudentDashboardData } from '../../types/attendease';
import { apiRequest } from '../../utils/api';
import { AttendanceCalendarView } from './AttendanceCalendarView';
import { AttendanceReportsView } from './AttendanceReportsView';
import { LeaveManagementView } from './LeaveManagementView';
import { NotificationsView } from './NotificationsView';
import { ProfileSettingsView } from './ProfileSettingsView';
import { RiskPredictorView } from './RiskPredictorView';
import { SmartCalculatorView } from './SmartCalculatorView';
import { StudentOverview } from './StudentOverview';
import { SubjectWiseView } from './SubjectWiseView';

const NAV_ITEMS = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'subjects', label: 'Subject Attendance', icon: BookOpen },
  { id: 'calculator', label: 'Smart Calculator', icon: Calculator },
  { id: 'predictor', label: 'Risk Predictor', icon: ShieldAlert },
  { id: 'calendar', label: 'Attendance Calendar', icon: Calendar },
  { id: 'leaves', label: 'Leave Requests', icon: FileText },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'reports', label: 'Analytics & Reports', icon: BarChart3 },
  { id: 'profile', label: 'My Profile', icon: UserCircle },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const StudentPortal: React.FC = () => {
  const { token, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<string>('overview');
  const [initialStatusFilter, setInitialStatusFilter] = useState<'ALL' | 'BELOW75' | '75TO84' | '85PLUS'>('ALL');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [dashboard, setDashboard] = useState<StudentDashboardData | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const fetchDashboard = useCallback(
    async (silent = false) => {
      if (!token) return;
      if (silent) setRefreshing(true);
      try {
        const [dash, notifRes] = await Promise.all([
          apiRequest<StudentDashboardData>('/api/student/dashboard', { token }),
          apiRequest<{ notifications: NotificationItem[] }>('/api/notifications', { token }),
        ]);
        setDashboard(dash);
        setNotifications(notifRes.notifications);
        setError(null);
      } catch (err) {
        if (!silent) {
          setError(err instanceof Error ? err.message : 'Unable to load student portal.');
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token]
  );

  useEffect(() => {
    fetchDashboard(false);
  }, [fetchDashboard]);

  // Keep dashboard synchronized when attendance records change in another session/tab
  useEffect(() => {
    if (!token) return;
    const handleFocus = () => {
      fetchDashboard(true);
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchDashboard(true);
      }
    };
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    const intervalId = window.setInterval(() => {
      fetchDashboard(true);
    }, 15000);
    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(intervalId);
    };
  }, [token, fetchDashboard]);

  const handleNavigate = (tab: string, options?: { filterShortage?: boolean }) => {
    setInitialStatusFilter(options?.filterShortage ? 'BELOW75' : 'ALL');
    setActiveTab(tab);
    if (tab === 'overview' || tab === 'subjects' || tab === 'reports' || tab === 'predictor') {
      fetchDashboard(true);
    }
  };

  const handleUpdateGoal = async (targetPercentage: number) => {
    if (!token) return;
    await apiRequest('/api/student/goal', {
      method: 'PATCH',
      token,
      body: { targetPercentage },
    });
    await fetchDashboard(true);
  };

  const handleMarkRead = async (id: number) => {
    if (!token) return;
    try {
      await apiRequest(`/api/notifications/${id}/read`, { method: 'PATCH', token });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to mark notification as read.');
    }
  };

  const handleMarkAllRead = async () => {
    if (!token) return;
    try {
      await apiRequest('/api/notifications/read-all', { method: 'POST', token });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to mark all notifications as read.');
    }
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const q = searchQuery.trim().toLowerCase();
  const quickSearchMatches =
    q && dashboard
      ? [
          ...(dashboard.user.fullName.toLowerCase().includes(q) ||
          dashboard.student.usn.toLowerCase().includes(q)
            ? [
                {
                  type: `My Record (${dashboard.overall.statusBand})`,
                  label: `${dashboard.user.fullName} · ${dashboard.student.usn} · ${dashboard.overall.attended}/${dashboard.overall.totalConducted} (${dashboard.overall.percentage.toFixed(1)}%)`,
                  tab: 'overview',
                },
              ]
            : []),
          ...dashboard.subjects
            .filter(
              (s) => s.code.toLowerCase().includes(q) || s.name.toLowerCase().includes(q)
            )
            .map((s) => ({
              type: 'Subject',
              label: `${s.code} · ${s.name} (${s.percentage.toFixed(1)}%)`,
              tab: 'subjects',
            })),
          ...notifications
            .filter(
              (n) => n.title.toLowerCase().includes(q) || n.message.toLowerCase().includes(q)
            )
            .slice(0, 3)
            .map((n) => ({
              type: 'Notification',
              label: n.title,
              tab: 'notifications',
            })),
        ]
      : [];

  return (
    <div className="attendease-canvas flex min-h-screen text-[#312E81]">
      {/* Desktop Deep Royal Indigo Sidebar */}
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
                  onClick={() => handleNavigate(item.id)}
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
                  {item.id === 'notifications' && unreadCount > 0 && (
                    <span className="rounded-full bg-[#8B5CF6] px-2 py-0.5 font-mono text-[11px] font-semibold text-white tabular-nums">
                      {unreadCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-white/10 p-4">
          {dashboard && (
            <div className="mb-3 flex items-center gap-3 rounded-xl bg-white/5 px-3 py-2.5">
              <img
                src={
                  dashboard.user.avatarUrl ||
                  '/src/assets/images/avatar_student_portrait_1796393023349.jpg'
                }
                alt={dashboard.user.fullName}
                referrerPolicy="no-referrer"
                className="h-8 w-8 rounded-lg object-cover"
              />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-white">
                  {dashboard.user.fullName}
                </p>
                <p className="font-mono text-[11px] text-indigo-200">{dashboard.student.usn}</p>
              </div>
            </div>
          )}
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

      {/* Animated Mobile Drawer */}
      <AnimatePresence>
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-[#1E1B4B]/60 backdrop-blur-xs"
              onClick={() => setMobileNavOpen(false)}
            />
            <motion.aside
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ duration: 0.2 }}
              className="attendease-sidebar relative z-10 flex max-h-screen w-68 flex-col justify-between text-white"
            >
              <div className="flex min-h-0 flex-1 flex-col">
                <div className="flex items-center justify-between border-b border-white/10 px-5 py-4 shrink-0">
                  <div className="flex items-center gap-2.5">
                    <GraduationCap className="h-5 w-5 text-indigo-200" />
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
                    const active = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          handleNavigate(item.id);
                          setMobileNavOpen(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                          active ? 'bg-[#4F46E5] text-white' : 'text-indigo-100 hover:bg-white/10'
                        }`}
                      >
                        <span className="flex items-center gap-3">
                          <Icon className="h-4 w-4" />
                          <span>{item.label}</span>
                        </span>
                        {item.id === 'notifications' && unreadCount > 0 && (
                          <span className="font-mono text-xs">{unreadCount}</span>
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
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-indigo-100 bg-white/85 px-4 py-3 backdrop-blur-md sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open menu"
              className="rounded-xl border border-indigo-200 p-2 text-[#312E81] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="hidden text-xs font-medium text-slate-500 sm:block">
              <span>Student Portal</span>
              <span className="mx-2">/</span>
              <span className="font-semibold text-[#312E81]">
                {NAV_ITEMS.find((n) => n.id === activeTab)?.label}
              </span>
            </div>
          </div>

          {/* Smart Search */}
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search subjects, attendance, or alerts..."
              className="w-full rounded-full border border-indigo-100 bg-[#EFF6FF]/70 py-2 pl-9 pr-4 text-xs text-[#312E81] focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/15"
            />
            {quickSearchMatches.length > 0 && (
              <div className="absolute left-0 right-0 top-11 z-40 divide-y divide-indigo-50 rounded-2xl border border-indigo-100 bg-white shadow-lg">
                {quickSearchMatches.map((m, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      handleNavigate(m.tab);
                      setSearchQuery('');
                    }}
                    className="flex w-full items-center justify-between px-4 py-2.5 text-left text-xs hover:bg-[#EFF6FF] cursor-pointer"
                  >
                    <span className="truncate font-medium text-[#312E81]">{m.label}</span>
                    <span className="ml-2 text-[11px] font-semibold text-[#4F46E5] shrink-0">
                      {m.type}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => fetchDashboard(true)}
              aria-label="Refresh attendance data"
              title="Refresh attendance data"
              className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#312E81] shadow-xs hover:bg-[#EFF6FF] transition-colors cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-[#4F46E5] ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('notifications')}
              className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#312E81] shadow-xs hover:bg-[#EFF6FF] transition-colors cursor-pointer shrink-0"
            >
              <Bell className="h-4 w-4 text-[#4F46E5]" />
              <span className="font-mono tabular-nums">{unreadCount}</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-8">
          {loading ? (
            <div className="space-y-4">
              <div className="h-28 animate-pulse rounded-2xl bg-[#EFF6FF]" />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-5">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="h-28 animate-pulse rounded-2xl bg-white/80" />
                ))}
              </div>
            </div>
          ) : error || !dashboard ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-[#DC5252]">
              {error || 'Student dashboard data could not be loaded.'}
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
              >
                {activeTab === 'overview' && (
                  <StudentOverview
                    data={dashboard}
                    onUpdateGoal={handleUpdateGoal}
                    onNavigate={handleNavigate}
                  />
                )}
                {activeTab === 'subjects' && (
                  <SubjectWiseView
                    studentName={dashboard.user.fullName}
                    usn={dashboard.student.usn}
                    initialSubjects={dashboard.subjects}
                    globalSearchQuery={searchQuery}
                    initialStatusTier={initialStatusFilter}
                  />
                )}
                {activeTab === 'calculator' && (
                  <SmartCalculatorView
                    overallAttended={dashboard.overall.attended}
                    overallConducted={dashboard.overall.totalConducted}
                    subjects={dashboard.subjects}
                  />
                )}
                {activeTab === 'predictor' && (
                  <RiskPredictorView
                    subjects={dashboard.subjects}
                    overallPercentage={dashboard.overall.percentage}
                    overallAttended={dashboard.overall.attended}
                    overallConducted={dashboard.overall.totalConducted}
                    onOpenCalculator={() => handleNavigate('calculator')}
                  />
                )}
                {activeTab === 'calendar' && <AttendanceCalendarView />}
                {activeTab === 'leaves' && (
                  <LeaveManagementView
                    subjects={dashboard.subjects}
                    onLeaveSubmitted={fetchDashboard}
                  />
                )}
                {activeTab === 'notifications' && (
                  <NotificationsView
                    notifications={notifications}
                    onMarkRead={handleMarkRead}
                    onMarkAllRead={handleMarkAllRead}
                    searchQuery={searchQuery}
                  />
                )}
                {activeTab === 'reports' && (
                  <AttendanceReportsView
                    dashboard={dashboard}
                    onNavigateSubjects={() => handleNavigate('subjects')}
                  />
                )}
                {(activeTab === 'profile' || activeTab === 'settings') && (
                  <ProfileSettingsView
                    mode={activeTab === 'profile' ? 'profile' : 'settings'}
                    dashboard={dashboard}
                    onUpdateGoal={handleUpdateGoal}
                    onRefreshDashboard={() => fetchDashboard(true)}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          )}
        </main>
      </div>
    </div>
  );
};
