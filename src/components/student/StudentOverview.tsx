import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bell,
  BookOpen,
  Calculator,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  FilePlus2,
  GraduationCap,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Target,
  TrendingUp,
  UserCheck,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AttendanceStatus, StudentDashboardData } from '../../types/attendease';
import { downloadPdfReport } from '../../utils/exportReports';
import { SubjectStatusTier } from './SubjectWiseView';

interface StudentOverviewProps {
  data: StudentDashboardData;
  onUpdateGoal: (targetPercentage: number) => Promise<void>;
  onNavigate: (tab: string, options?: { filterShortage?: boolean }) => void;
}

export const StudentOverview: React.FC<StudentOverviewProps> = ({
  data,
  onUpdateGoal,
  onNavigate,
}) => {
  const [goalInput, setGoalInput] = useState<number>(data.student.targetPercentage);
  const [savingGoal, setSavingGoal] = useState(false);
  const [goalSavedMsg, setGoalSavedMsg] = useState(false);
  const [goalErrorMsg, setGoalErrorMsg] = useState<string | null>(null);
  const [downloadingReport, setDownloadingReport] = useState(false);
  const [selectedDay, setSelectedDay] = useState<string>('ALL');
  const [subjectTier, setSubjectTier] = useState<SubjectStatusTier>('ALL');

  useEffect(() => {
    setGoalInput(data.student.targetPercentage);
  }, [data.student.targetPercentage]);

  const below75Count = data.subjects.filter(
    (s) => s.totalConducted > 0 && s.statusBand === AttendanceStatus.SHORTAGE
  ).length;

  const filteredSubjects = data.subjects.filter((s) => {
    if (subjectTier === 'BELOW75') return s.totalConducted > 0 && s.percentage < 75;
    if (subjectTier === '75TO84') return s.totalConducted > 0 && s.percentage >= 75 && s.percentage < 85;
    if (subjectTier === '85PLUS') return s.totalConducted > 0 && s.percentage >= 85;
    return true;
  });

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingGoal(true);
    setGoalSavedMsg(false);
    setGoalErrorMsg(null);
    try {
      await onUpdateGoal(goalInput);
      setGoalSavedMsg(true);
      setTimeout(() => setGoalSavedMsg(false), 2500);
    } catch (err) {
      setGoalErrorMsg(err instanceof Error ? err.message : 'Unable to save goal.');
    } finally {
      setSavingGoal(false);
    }
  };

  const handleQuickDownloadReport = () => {
    setDownloadingReport(true);
    setTimeout(() => {
      downloadPdfReport({
        filename: `AttendEase_${data.student.usn}_Summary`,
        title: `${data.user.fullName} (${data.student.usn})`,
        subtitle: `${data.student.department} · Semester ${data.student.semester} Sec ${data.student.section}`,
        columns: ['Code', 'Subject Name', 'Faculty', 'Conducted', 'Attended', 'Absent', 'Attendance %'],
        rows: data.subjects.map((s) => [
          s.code,
          s.name,
          s.facultyName,
          s.totalConducted,
          s.attended,
          s.absent,
          `${s.percentage.toFixed(2)}%`,
        ]),
      });
      setDownloadingReport(false);
    }, 250);
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const pct = Math.min(100, Math.max(0, data.overall.percentage));
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (pct / 100) * circumference;

  const ringColor =
    pct >= 85 ? '#14B8A6' : pct >= 75 ? '#F59E0B' : '#DC5252';

  const overallBandLabel =
    data.overall.totalConducted === 0
      ? 'NO CLASSES'
      : data.overall.statusBand === AttendanceStatus.SAFE
      ? 'ELIGIBLE · SAFE (85%+)'
      : data.overall.statusBand === AttendanceStatus.WARNING
      ? 'ELIGIBLE · WARNING (75%–84%)'
      : 'AT RISK · SHORTAGE (<75%)';

  const eligibilityShort =
    data.overall.totalConducted === 0
      ? 'Pending Sessions'
      : data.overall.percentage >= 85
      ? 'Eligible (Safe)'
      : data.overall.percentage >= 75
      ? 'Eligible (Warning)'
      : 'Shortage (<75%)';

  const statusLabel = (s: string) => {
    if (s === 'PRESENT') return 'Present';
    if (s === 'LATE') return 'Late';
    if (s === 'ON_LEAVE') return 'Approved Leave';
    return 'Absent';
  };

  const statusTextColor = (s: string) => {
    if (s === 'PRESENT') return 'text-[#0F766E] bg-teal-50 border-teal-200';
    if (s === 'LATE') return 'text-amber-700 bg-amber-50 border-amber-200';
    if (s === 'ON_LEAVE') return 'text-[#4F46E5] bg-[#EFF6FF] border-indigo-200';
    return 'text-[#DC5252] bg-rose-50 border-rose-200';
  };

  const timetableDays = ['ALL', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'];
  const visibleTimetable = data.timetable.filter(
    (t) => selectedDay === 'ALL' || t.dayOfWeek === selectedDay
  );

  const quickActions = [
    {
      label: 'Check My Attendance',
      icon: ClipboardCheck,
      style: 'bg-[#4F46E5] text-white hover:bg-[#4338CA] shadow-sm',
      onClick: () => onNavigate('subjects'),
    },
    {
      label: 'Smart Calculator',
      icon: Calculator,
      style: 'bg-[#8B5CF6] text-white hover:bg-[#7C3AED] shadow-sm',
      onClick: () => onNavigate('calculator'),
    },
    {
      label: 'Risk Predictor',
      icon: ShieldAlert,
      style: 'bg-amber-50 text-amber-800 hover:bg-amber-100/80 border border-amber-200',
      onClick: () => onNavigate('predictor'),
    },
    {
      label: 'Apply for Leave',
      icon: FilePlus2,
      style: 'bg-[#EFF6FF] text-[#4F46E5] hover:bg-[#EDE9FE] border border-indigo-200',
      onClick: () => onNavigate('leaves'),
    },
    {
      label: downloadingReport ? 'Generating PDF...' : 'Download Report',
      icon: downloadingReport ? Loader2 : Download,
      spin: downloadingReport,
      style: 'bg-white text-[#312E81] hover:bg-[#EFF6FF] border border-indigo-200/80 shadow-sm',
      onClick: handleQuickDownloadReport,
    },
    {
      label: 'Analytics & Summary',
      icon: BarChart3,
      style: 'bg-[#EFF6FF] text-[#312E81] hover:bg-[#EDE9FE] border border-indigo-200',
      onClick: () => onNavigate('reports'),
    },
    {
      label: 'Check Shortage (<75%)',
      icon: AlertTriangle,
      style: 'bg-rose-50 text-[#DC5252] hover:bg-rose-100/80 border border-rose-200',
      onClick: () => onNavigate('subjects', { filterShortage: true }),
    },
    {
      label: 'Weekly Timetable',
      icon: CalendarClock,
      style: 'bg-teal-50 text-[#0F766E] hover:bg-teal-100/70 border border-teal-200',
      onClick: () => scrollToSection('weekly-timetable'),
    },
    {
      label: 'Set Attendance Goal',
      icon: Target,
      style: 'bg-[#EDE9FE] text-[#6D28D9] hover:bg-violet-200/70 border border-violet-200',
      onClick: () => scrollToSection('goal-tracker-card'),
    },
  ];

  const tierButtons: { id: SubjectStatusTier; label: string }[] = [
    { id: 'ALL', label: 'All Subjects' },
    { id: 'BELOW75', label: 'Below 75%' },
    { id: '75TO84', label: '75–84%' },
    { id: '85PLUS', label: '85% and Above' },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome Banner with Gradient + Circular Progress Ring */}
      <div className="relative overflow-hidden rounded-3xl border border-indigo-200/60 bg-gradient-to-r from-[#EFF6FF] via-white to-[#EDE9FE] p-6 shadow-[0_12px_32px_-10px_rgba(79,70,229,0.16)] sm:p-7">
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-[#4F46E5]/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-14 left-1/3 h-44 w-44 rounded-full bg-[#8B5CF6]/12 blur-2xl" />

        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <img
              src={
                data.user.avatarUrl ||
                '/src/assets/images/avatar_student_portrait_1796393023349.jpg'
              }
              alt={data.user.fullName}
              referrerPolicy="no-referrer"
              className="h-16 w-16 rounded-2xl border-2 border-white object-cover shadow-md"
            />
            <div>
              <p className="text-xs font-semibold text-[#6D28D9]">
                Student Academic Portal · Term {data.student.academicYear}
              </p>
              <h1 className="mt-1 font-display text-2xl font-bold text-[#312E81] sm:text-3xl">
                Welcome back, {data.user.fullName}
              </h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-slate-600">
                <span className="font-mono font-semibold text-[#4F46E5]">
                  USN: {data.student.usn}
                </span>
                <span aria-hidden="true">·</span>
                <span>{data.student.department}</span>
                <span aria-hidden="true">·</span>
                <span>
                  Semester {data.student.semester}, Section {data.student.section}
                </span>
              </div>
            </div>
          </div>

          {/* Circular Attendance Progress Ring */}
          <div className="flex items-center gap-5 rounded-2xl border border-white/90 bg-white/85 px-5 py-4 shadow-sm backdrop-blur-sm self-start lg:self-auto">
            <div className="relative flex h-28 w-28 items-center justify-center shrink-0">
              <svg className="h-28 w-28 -rotate-90" viewBox="0 0 120 120">
                <circle
                  cx="60"
                  cy="60"
                  r={radius}
                  stroke="#EFF6FF"
                  strokeWidth="10"
                  fill="none"
                />
                <circle
                  cx="60"
                  cy="60"
                  r={radius}
                  stroke={ringColor}
                  strokeWidth="10"
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-all duration-700"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-mono text-xl font-bold text-[#312E81] tabular-nums">
                  {pct.toFixed(1)}%
                </span>
                <span className="text-[10px] font-medium text-slate-500">Overall</span>
              </div>
            </div>

            <div className="space-y-1 text-xs">
              <p className="font-semibold text-[#312E81]">{overallBandLabel}</p>
              <p className="text-slate-600 font-mono tabular-nums">
                {data.overall.attended} / {data.overall.totalConducted} attended
              </p>
              <p className="text-[11px] text-slate-500">
                Subjects: <strong className="text-[#312E81]">{data.subjects.length}</strong> · Goal:{' '}
                <strong className="text-[#6D28D9]">{data.student.targetPercentage}%</strong>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 6 Dashboard Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <div className="attendease-card group rounded-2xl bg-gradient-to-br from-white to-[#EFF6FF]/75 p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">Overall %</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#4F46E5]">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-mono text-3xl font-bold text-[#312E81] tabular-nums">
            {data.overall.percentage.toFixed(1)}%
          </p>
          <p className="mt-1.5 text-xs font-medium text-[#4F46E5]">Target {data.student.targetPercentage}%</p>
        </div>

        <div className="attendease-card group rounded-2xl bg-gradient-to-br from-white to-slate-50 p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">Conducted</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-[#312E81]">
              <BookOpen className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-mono text-3xl font-bold text-[#312E81] tabular-nums">
            {data.overall.totalConducted}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">Total sessions</p>
        </div>

        <div className="attendease-card group rounded-2xl bg-gradient-to-br from-white to-teal-50/55 p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">Attended</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-[#14B8A6]">
              <UserCheck className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-mono text-3xl font-bold text-[#0F766E] tabular-nums">
            {data.overall.attended}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            Includes {data.overall.late} late
          </p>
        </div>

        <div className="attendease-card group rounded-2xl bg-gradient-to-br from-white to-rose-50/45 p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">Missed</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-[#DC5252]">
              <XCircle className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-mono text-3xl font-bold text-[#DC5252] tabular-nums">
            {data.overall.absent}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            {data.overall.onLeave} leave days
          </p>
        </div>

        <div className="attendease-card group rounded-2xl bg-gradient-to-br from-white to-[#EDE9FE]/65 p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">Subjects</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EDE9FE] text-[#8B5CF6]">
              <GraduationCap className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-mono text-3xl font-bold text-[#312E81] tabular-nums">
            {data.subjects.length}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            {below75Count} below 75%
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('predictor')}
          className="attendease-card group rounded-2xl bg-gradient-to-br from-white to-amber-50/50 p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md cursor-pointer focus-visible:outline-2 focus-visible:outline-[#4F46E5]"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">Eligibility</span>
            <span
              className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                below75Count > 0 || data.overall.percentage < 75
                  ? 'bg-rose-50 text-[#DC5252]'
                  : 'bg-teal-50 text-[#14B8A6]'
              }`}
            >
              {below75Count > 0 || data.overall.percentage < 75 ? (
                <AlertTriangle className="h-4 w-4" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
            </span>
          </div>
          <p
            className={`mt-3 font-display text-lg font-bold ${
              data.overall.percentage >= 85
                ? 'text-[#0F766E]'
                : data.overall.percentage >= 75
                ? 'text-amber-700'
                : 'text-[#DC5252]'
            }`}
          >
            {eligibilityShort}
          </p>
          <p className="mt-1.5 text-xs font-medium text-[#4F46E5]">
            Open Risk Predictor →
          </p>
        </button>
      </div>

      {/* Quick Actions */}
      <div className="attendease-card rounded-2xl p-6">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-base font-bold text-[#312E81]">Quick Actions</h2>
            <p className="text-xs text-slate-500">
              Jump directly to subject attendance, smart calculator, risk predictor, and reports
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {quickActions.map((act) => {
            const Icon = act.icon;
            return (
              <button
                key={act.label}
                type="button"
                onClick={act.onClick}
                className={`inline-flex items-center gap-2.5 rounded-full px-4 py-2.5 text-xs font-semibold transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] cursor-pointer ${act.style}`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${act.spin ? 'animate-spin' : ''}`} />
                <span className="truncate">{act.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Subject Progress Bars + Attendance Insights */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="attendease-card rounded-2xl p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-indigo-100/70 pb-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#312E81]">
                Subject-Wise Progress
              </h2>
              <p className="text-xs text-slate-500">
                Teal: 85%+ · Amber: 75%–84% · Red: Below 75%
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('subjects')}
              className="inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] px-3 py-1.5 text-xs font-semibold text-[#4F46E5] hover:bg-[#EDE9FE] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Full Breakdown</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {tierButtons.map((tb) => (
              <button
                key={tb.id}
                type="button"
                onClick={() => setSubjectTier(tb.id)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  subjectTier === tb.id
                    ? 'bg-[#4F46E5] text-white'
                    : 'bg-[#EFF6FF] text-slate-600 hover:bg-[#EDE9FE] hover:text-[#312E81]'
                }`}
              >
                {tb.label}
              </button>
            ))}
          </div>

          <div className="mt-4 divide-y divide-indigo-100/60">
            {filteredSubjects.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                No subjects fall in this attendance band.
              </p>
            ) : (
              filteredSubjects.map((sub) => {
                const band =
                  sub.statusBand ||
                  (sub.percentage >= 85
                    ? AttendanceStatus.SAFE
                    : sub.percentage >= 75
                    ? AttendanceStatus.WARNING
                    : AttendanceStatus.SHORTAGE);
                const noClasses = sub.totalConducted === 0;
                const barColor = noClasses
                  ? 'bg-slate-300'
                  : band === AttendanceStatus.SAFE
                  ? 'bg-[#14B8A6]'
                  : band === AttendanceStatus.WARNING
                  ? 'bg-[#F59E0B]'
                  : 'bg-[#DC5252]';
                const badgeStyle = noClasses
                  ? 'bg-slate-50 text-slate-600 border-slate-200'
                  : band === AttendanceStatus.SAFE
                  ? 'bg-teal-50 text-[#0F766E] border-teal-200'
                  : band === AttendanceStatus.WARNING
                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                  : 'bg-rose-50 text-[#DC5252] border-rose-200';
                const statusText = noClasses
                  ? 'NO CLASSES'
                  : band === AttendanceStatus.SAFE
                  ? 'SAFE'
                  : band === AttendanceStatus.WARNING
                  ? 'WARNING'
                  : 'SHORTAGE';

                return (
                  <div key={sub.subjectId} className="py-3.5 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#312E81]">
                          <span className="font-mono text-xs text-[#4F46E5]">{sub.code}</span> ·{' '}
                          {sub.name}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {sub.facultyName} · {sub.attended}/{sub.totalConducted} attended
                        </p>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-wide ${badgeStyle}`}
                        >
                          {statusText}
                        </span>
                        <span className="font-mono text-sm font-bold text-[#312E81] tabular-nums">
                          {sub.percentage.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                    <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#EFF6FF]">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                        style={{ width: `${Math.min(100, sub.percentage)}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Attendance Insights + Personal Goal Card */}
        <div className="space-y-6 lg:col-span-5">
          <div className="attendease-card rounded-2xl bg-gradient-to-br from-white to-[#EDE9FE]/55 p-6">
            <h2 className="font-display text-base font-bold text-[#312E81]">
              Attendance Insights (75% · 80% · 85%)
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Consecutive classes needed or safe skips for your overall standing
            </p>

            <div className="mt-4 grid grid-cols-3 gap-3">
              {[
                {
                  pct: 75,
                  needed: data.overall.classesNeededFor75,
                  skips: data.overall.safeSkipsFor75,
                },
                {
                  pct: 80,
                  needed: data.overall.classesNeededFor80,
                  skips: data.overall.safeSkipsFor80,
                },
                {
                  pct: 85,
                  needed: data.overall.classesNeededFor85,
                  skips: data.overall.safeSkipsFor85,
                },
              ].map((t) => {
                const met = data.overall.percentage >= t.pct;
                return (
                  <div
                    key={t.pct}
                    className="rounded-xl border border-indigo-100 bg-white p-3.5 text-center"
                  >
                    <p className="font-mono text-xs font-bold text-[#4F46E5]">{t.pct}% Target</p>
                    {met ? (
                      <>
                        <p className="mt-2 font-mono text-lg font-bold text-[#14B8A6] tabular-nums">
                          {t.skips} skips
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">Safe buffer</p>
                      </>
                    ) : (
                      <>
                        <p className="mt-2 font-mono text-lg font-bold text-[#DC5252] tabular-nums">
                          +{t.needed}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">Need consecutive</p>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Personal Attendance Goal Card */}
          <div id="goal-tracker-card" className="attendease-card rounded-2xl p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EDE9FE] text-[#8B5CF6]">
                  <Target className="h-4 w-4" />
                </span>
                <h2 className="font-display text-base font-bold text-[#312E81]">
                  My Attendance Goal
                </h2>
              </div>
              <span className="font-mono text-sm font-bold text-[#6D28D9] tabular-nums">
                {data.student.targetPercentage}%
              </span>
            </div>

            <div className="mt-4">
              <div className="flex justify-between text-xs text-slate-600">
                <span>Current: {data.overall.percentage.toFixed(1)}%</span>
                <span>
                  {data.overall.percentage >= data.student.targetPercentage
                    ? `On track · ${data.goalSafeSkips} safe skips`
                    : data.goalNeededClasses === null || !Number.isFinite(data.goalNeededClasses)
                    ? '100% requires zero missed classes'
                    : `Need ${data.goalNeededClasses} consecutive classes`}
                </span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#EFF6FF]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#4F46E5] to-[#8B5CF6] transition-all"
                  style={{
                    width: `${Math.min(
                      100,
                      (data.overall.percentage / Math.max(1, data.student.targetPercentage)) * 100
                    )}%`,
                  }}
                />
              </div>
            </div>

            <form onSubmit={handleSaveGoal} className="mt-4 flex items-center gap-3">
              <input
                type="range"
                min={50}
                max={100}
                value={goalInput}
                onChange={(e) => setGoalInput(Number(e.target.value))}
                className="flex-1 accent-[#8B5CF6]"
              />
              <span className="w-11 text-right font-mono text-xs font-bold text-[#312E81] tabular-nums">
                {goalInput}%
              </span>
              <button
                type="submit"
                disabled={savingGoal}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#8B5CF6] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#7C3AED] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {savingGoal && <Loader2 className="h-3 w-3 animate-spin" />}
                <span>{savingGoal ? 'Saving' : 'Save Goal'}</span>
              </button>
            </form>
            {goalSavedMsg && (
              <p className="mt-2 flex items-center gap-1 text-xs font-medium text-[#0F766E]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Goal saved to your student profile.</span>
              </p>
            )}
            {goalErrorMsg && (
              <p className="mt-2 text-xs font-medium text-[#DC5252]">{goalErrorMsg}</p>
            )}
          </div>
        </div>
      </div>

      {/* Subject-Wise Attendance Table */}
      <div className="attendease-card overflow-hidden rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-indigo-100/70 px-6 py-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#312E81]">
              Subject-Wise Attendance Table
            </h2>
            <p className="text-xs text-slate-500">
              Complete breakdown of total conducted, attended classes, percentage, and standing status
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('subjects')}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] px-3.5 py-1.5 text-xs font-semibold text-[#4F46E5] hover:bg-[#EDE9FE] transition-colors cursor-pointer"
          >
            <span>Filter &amp; Export</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-indigo-100 bg-[#EFF6FF]/70 text-slate-600">
              <tr>
                <th className="px-6 py-3 font-semibold">Subject</th>
                <th className="px-6 py-3 font-semibold">Faculty</th>
                <th className="px-6 py-3 font-semibold text-right">Total Classes</th>
                <th className="px-6 py-3 font-semibold text-right">Attended</th>
                <th className="px-6 py-3 font-semibold text-right">Absent</th>
                <th className="px-6 py-3 font-semibold text-right">Attendance %</th>
                <th className="px-6 py-3 font-semibold text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-indigo-100/60">
              {filteredSubjects.map((sub) => {
                const band = sub.statusBand;
                const noClasses = sub.totalConducted === 0;
                const badgeClass = noClasses
                  ? 'border-slate-200 bg-slate-50 text-slate-600'
                  : band === AttendanceStatus.SAFE
                  ? 'border-teal-200 bg-teal-50 text-[#0F766E]'
                  : band === AttendanceStatus.WARNING
                  ? 'border-amber-200 bg-amber-50 text-amber-700'
                  : 'border-rose-200 bg-rose-50 text-[#DC5252]';
                const statusLabelText = noClasses
                  ? 'NO CLASSES'
                  : band === AttendanceStatus.SAFE
                  ? 'SAFE'
                  : band === AttendanceStatus.WARNING
                  ? 'WARNING'
                  : 'SHORTAGE';

                return (
                  <tr key={sub.subjectId} className="hover:bg-[#EFF6FF]/50">
                    <td className="px-6 py-3.5">
                      <span className="font-mono font-semibold text-[#4F46E5]">{sub.code}</span>
                      <span className="ml-2 font-semibold text-[#312E81]">{sub.name}</span>
                    </td>
                    <td className="px-6 py-3.5 text-slate-600">{sub.facultyName}</td>
                    <td className="px-6 py-3.5 text-right font-mono font-semibold text-[#312E81] tabular-nums">
                      {sub.totalConducted}
                    </td>
                    <td className="px-6 py-3.5 text-right font-mono font-semibold text-[#0F766E] tabular-nums">
                      {sub.attended}
                    </td>
                    <td className="px-6 py-3.5 text-right font-mono font-semibold text-[#DC5252] tabular-nums">
                      {sub.absent}
                    </td>
                    <td className="px-6 py-3.5 text-right font-mono font-bold text-[#312E81] tabular-nums">
                      {sub.percentage.toFixed(2)}%
                    </td>
                    <td className="px-6 py-3.5 text-center">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-wide ${badgeClass}`}
                      >
                        {statusLabelText}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Weekly Chart + Risk Recovery */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="attendease-card rounded-2xl p-6 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-indigo-100/70 pb-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#312E81]">
                Weekly Attendance Overview
              </h2>
              <p className="text-xs text-slate-500">
                Attended, missed, and approved leave sessions across recent weeks
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-semibold text-[#4F46E5] hover:underline cursor-pointer"
            >
              Analytics &amp; Reports
            </button>
          </div>
          <div className="mt-5 h-60 w-full">
            {data.weeklySummary.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.weeklySummary} barGap={6}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="weekLabel" tick={{ fontSize: 12, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748B' }} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="attended" name="Attended" fill="#14B8A6" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="missed" name="Missed" fill="#DC5252" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="onLeave" name="On Leave" fill="#4F46E5" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-slate-500">
                Weekly data will appear as sessions are marked.
              </div>
            )}
          </div>
        </div>

        <div className="attendease-card rounded-2xl p-6 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-indigo-100/70 pb-4">
            <h2 className="font-display text-base font-bold text-[#312E81]">
              Risk Predictor &amp; Recovery
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('predictor')}
              className="text-xs font-semibold text-[#8B5CF6] hover:underline cursor-pointer"
            >
              Open Predictor
            </button>
          </div>

          {data.atRiskSubjects.length === 0 ? (
            <div className="mt-6 flex items-center gap-2.5 rounded-xl bg-teal-50 p-4 text-sm text-[#0F766E]">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              <span>All enrolled subjects are safely above threshold.</span>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-indigo-100/60">
              {data.atRiskSubjects.slice(0, 4).map((item) => (
                <div key={item.subjectId} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-semibold text-[#312E81]">
                      <span className="font-mono text-xs text-slate-500">{item.code}</span> ·{' '}
                      {item.name}
                    </p>
                    <span
                      className={`font-mono text-xs font-bold tabular-nums ${
                        item.percentage < 75 ? 'text-[#DC5252]' : 'text-amber-700'
                      }`}
                    >
                      {item.percentage.toFixed(1)}%
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    {item.percentage < 75
                      ? `Attend ${item.classesNeededFor75} consecutive classes to restore 75%.`
                      : `Buffer: ${item.safeSkipsFor75} safe skips · Missing 2 drops to ${item.projectedIfMiss2.toFixed(
                          1
                        )}%.`}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Activity, Upcoming Timetable, Notifications */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="attendease-card rounded-2xl p-6">
          <div className="flex items-center justify-between border-b border-indigo-100/70 pb-3">
            <h2 className="font-display text-base font-bold text-[#312E81]">
              Recent Activity
            </h2>
            <Clock className="h-4 w-4 text-[#4F46E5]" />
          </div>
          <div className="mt-4 divide-y divide-indigo-100/60">
            {data.recentActivity.length === 0 ? (
              <p className="py-4 text-xs text-slate-500">No attendance entries logged yet.</p>
            ) : (
              data.recentActivity.slice(0, 5).map((act) => (
                <div key={act.id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#312E81]">
                      {act.subjectCode} · {act.subjectName}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                      {act.date} · {act.sessionSlot}
                    </p>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${statusTextColor(
                      act.status
                    )}`}
                  >
                    {statusLabel(act.status)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div id="weekly-timetable" className="attendease-card rounded-2xl p-6">
          <div className="flex items-center justify-between border-b border-indigo-100/70 pb-3">
            <h2 className="font-display text-base font-bold text-[#312E81]">
              Upcoming Timetable
            </h2>
            <CalendarClock className="h-4 w-4 text-[#8B5CF6]" />
          </div>

          <div className="mt-3 flex flex-wrap gap-1">
            {timetableDays.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setSelectedDay(d)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                  selectedDay === d
                    ? 'bg-[#4F46E5] text-white'
                    : 'bg-[#EFF6FF] text-slate-600 hover:bg-[#EDE9FE]'
                }`}
              >
                {d === 'ALL' ? 'All' : d.slice(0, 3)}
              </button>
            ))}
          </div>

          <div className="mt-3 divide-y divide-indigo-100/60">
            {visibleTimetable.length === 0 ? (
              <p className="py-4 text-xs text-slate-500">No classes scheduled for this filter.</p>
            ) : (
              visibleTimetable.slice(0, 5).map((tt) => (
                <div key={tt.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div className="min-w-0 pr-3">
                    <p className="truncate font-semibold text-[#312E81]">
                      {tt.subjectCode} · {tt.subjectName}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {tt.dayOfWeek} · Room {tt.room}
                    </p>
                  </div>
                  <span className="font-mono font-semibold text-[#4F46E5] whitespace-nowrap tabular-nums">
                    {tt.startTime}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="attendease-card rounded-2xl p-6">
          <div className="flex items-center justify-between border-b border-indigo-100/70 pb-3">
            <h2 className="font-display text-base font-bold text-[#312E81]">
              Notifications
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('notifications')}
              className="text-xs font-semibold text-[#4F46E5] hover:underline cursor-pointer"
            >
              View All
            </button>
          </div>
          <div className="mt-4 divide-y divide-indigo-100/60">
            {data.notifications.length === 0 ? (
              <p className="py-4 text-xs text-slate-500">No notifications right now.</p>
            ) : (
              data.notifications.slice(0, 4).map((n) => (
                <div key={n.id} className="py-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate font-semibold text-[#312E81]">{n.title}</p>
                    {!n.isRead && <Bell className="h-3.5 w-3.5 shrink-0 text-[#4F46E5]" />}
                  </div>
                  <p className="mt-1 line-clamp-2 text-slate-600">{n.message}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
