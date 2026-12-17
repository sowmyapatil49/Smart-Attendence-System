import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  PieChart as PieChartIcon,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../../context/AuthContext';
import { AttendanceLogItem, AttendanceStatus, StudentDashboardData } from '../../types/attendease';
import { apiRequest } from '../../utils/api';
import { downloadCsvReport, downloadPdfReport } from '../../utils/exportReports';

interface AttendanceReportsViewProps {
  dashboard: StudentDashboardData;
  onNavigateSubjects: () => void;
}

export const AttendanceReportsView: React.FC<AttendanceReportsViewProps> = ({
  dashboard,
  onNavigateSubjects,
}) => {
  const { token } = useAuth();
  const [records, setRecords] = useState<AttendanceLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    setLoadError(null);
    apiRequest<{ records: AttendanceLogItem[] }>('/api/student/attendance', { token })
      .then((res) => setRecords(res.records))
      .catch((err) => {
        setLoadError(err instanceof Error ? err.message : 'Unable to load attendance logs.');
      })
      .finally(() => setLoading(false));
  }, [token]);

  const monthlyData = useMemo(() => {
    const map = new Map<
      string,
      { month: string; attended: number; missed: number; onLeave: number; total: number }
    >();
    for (const r of records) {
      const m = r.date.slice(0, 7);
      const cur = map.get(m) || { month: m, attended: 0, missed: 0, onLeave: 0, total: 0 };
      if (r.status === 'PRESENT' || r.status === 'LATE') {
        cur.attended += 1;
        cur.total += 1;
      } else if (r.status === 'ABSENT') {
        cur.missed += 1;
        cur.total += 1;
      } else if (r.status === 'ON_LEAVE') {
        cur.onLeave += 1;
      }
      map.set(m, cur);
    }
    return Array.from(map.values())
      .sort((a, b) => a.month.localeCompare(b.month))
      .map((item) => ({
        ...item,
        percentage: item.total > 0 ? Number(((item.attended / item.total) * 100).toFixed(1)) : 0,
      }));
  }, [records]);

  const subjectChartData = useMemo(
    () =>
      dashboard.subjects.map((s) => ({
        code: s.code,
        name: s.name,
        percentage: Number(s.percentage.toFixed(1)),
        fill:
          s.percentage >= 85
            ? '#14B8A6'
            : s.percentage >= 75
            ? '#F59E0B'
            : '#DC5252',
      })),
    [dashboard.subjects]
  );

  const pieData = useMemo(
    () =>
      [
        { name: 'Present / Late', value: dashboard.overall.attended, color: '#14B8A6' },
        { name: 'Absent', value: dashboard.overall.absent, color: '#DC5252' },
        { name: 'Approved Leave', value: dashboard.overall.onLeave, color: '#4F46E5' },
      ].filter((d) => d.value > 0),
    [dashboard.overall]
  );

  const shortageSubjects = dashboard.subjects.filter(
    (s) => s.totalConducted > 0 && s.statusBand === AttendanceStatus.SHORTAGE
  );

  const handleDownloadPdf = () => {
    setDownloadingPdf(true);
    setTimeout(() => {
      downloadPdfReport({
        filename: `AttendEase_${dashboard.student.usn}_Full_Report`,
        title: `${dashboard.user.fullName} (${dashboard.student.usn})`,
        subtitle: `${dashboard.student.department} · Sem ${dashboard.student.semester} Sec ${dashboard.student.section}`,
        columns: [
          'Code',
          'Subject',
          'Faculty',
          'Conducted',
          'Attended',
          'Absent',
          'On Leave',
          'Attendance %',
          'Needed for 75%',
        ],
        rows: dashboard.subjects.map((s) => [
          s.code,
          s.name,
          s.facultyName,
          s.totalConducted,
          s.attended,
          s.absent,
          s.onLeave,
          `${s.percentage.toFixed(2)}%`,
          s.classesNeededFor75 > 0 ? `+${s.classesNeededFor75}` : 'Met',
        ]),
      });
      setDownloadingPdf(false);
    }, 250);
  };

  const handleDownloadCsv = () => {
    downloadCsvReport(
      `AttendEase_${dashboard.student.usn}_Full_Report`,
      [
        'Code',
        'Subject',
        'Faculty',
        'Conducted',
        'Attended',
        'Absent',
        'On Leave',
        'Attendance %',
        'Needed for 75%',
      ],
      dashboard.subjects.map((s) => [
        s.code,
        s.name,
        s.facultyName,
        s.totalConducted,
        s.attended,
        s.absent,
        s.onLeave,
        `${s.percentage.toFixed(2)}%`,
        s.classesNeededFor75,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#312E81]">
            Analytics &amp; Attendance Reports
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Subject comparison charts, monthly attendance trends, distribution breakdown, and
            verified PDF/CSV exports.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-white px-4 py-2 text-xs font-semibold text-[#312E81] shadow-sm hover:bg-[#EFF6FF] transition-all cursor-pointer"
          >
            <FileSpreadsheet className="h-4 w-4 text-[#14B8A6]" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            disabled={downloadingPdf}
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-70 transition-all cursor-pointer"
          >
            {downloadingPdf ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span>{downloadingPdf ? 'Generating PDF...' : 'Download PDF Report'}</span>
          </button>
        </div>
      </div>

      {/* Row 1: Subject-Wise Comparison BarChart + Present/Absent Donut */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="attendease-card rounded-2xl p-6 lg:col-span-7">
          <div className="flex items-center gap-2 border-b border-indigo-100/70 pb-4">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#4F46E5]">
              <BarChart3 className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-[#312E81]">
                Subject-Wise Percentage Comparison
              </h2>
              <p className="text-xs text-slate-500">Dashed threshold line marks 75% eligibility</p>
            </div>
          </div>

          <div className="mt-5 h-64 w-full">
            {subjectChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={subjectChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="code" tick={{ fontSize: 12, fill: '#64748B' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748B' }} />
                  <Tooltip formatter={(v) => `${v ?? 0}%`} />
                  <ReferenceLine y={75} stroke="#DC5252" strokeDasharray="4 4" label="75%" />
                  <Bar dataKey="percentage" name="Attendance %" radius={[6, 6, 0, 0]}>
                    {subjectChartData.map((entry) => (
                      <Cell key={entry.code} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-slate-500">
                No enrolled subject data available.
              </div>
            )}
          </div>
        </div>

        <div className="attendease-card rounded-2xl p-6 lg:col-span-5">
          <div className="flex items-center gap-2 border-b border-indigo-100/70 pb-4">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EDE9FE] text-[#8B5CF6]">
              <PieChartIcon className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-[#312E81]">
                Present vs Absent Distribution
              </h2>
              <p className="text-xs text-slate-500">Overall session outcomes breakdown</p>
            </div>
          </div>

          <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row">
            <div className="h-48 w-48 shrink-0">
              {pieData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={44}
                      outerRadius={72}
                      paddingAngle={3}
                    >
                      {pieData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-slate-500">
                  No records yet
                </div>
              )}
            </div>

            <div className="w-full space-y-2.5 text-xs">
              <div className="flex items-center justify-between rounded-xl bg-teal-50/70 px-3 py-2">
                <span className="flex items-center gap-2 font-medium text-[#0F766E]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#14B8A6]" />
                  Present / Late
                </span>
                <span className="font-mono font-bold text-[#0F766E] tabular-nums">
                  {dashboard.overall.attended}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-rose-50/70 px-3 py-2">
                <span className="flex items-center gap-2 font-medium text-[#DC5252]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#DC5252]" />
                  Absent
                </span>
                <span className="font-mono font-bold text-[#DC5252] tabular-nums">
                  {dashboard.overall.absent}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-[#EFF6FF] px-3 py-2">
                <span className="flex items-center gap-2 font-medium text-[#4F46E5]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#4F46E5]" />
                  Approved Leave
                </span>
                <span className="font-mono font-bold text-[#4F46E5] tabular-nums">
                  {dashboard.overall.onLeave}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: Monthly Trend Area/Bar Chart & Shortage Audit */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="attendease-card rounded-2xl p-6 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-indigo-100/70 pb-4">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#4F46E5]">
                <BarChart3 className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-display text-base font-bold text-[#312E81]">
                  Monthly Attendance Trends
                </h2>
                <p className="text-xs text-slate-500">Attendance percentage trend across months</p>
              </div>
            </div>
          </div>

          <div className="mt-5 h-64 w-full">
            {loading ? (
              <div className="h-full animate-pulse rounded-xl bg-slate-100" />
            ) : loadError ? (
              <div className="flex h-full items-center justify-center rounded-xl bg-rose-50 p-4 text-xs font-medium text-[#DC5252]">
                {loadError}
              </div>
            ) : monthlyData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyData}>
                  <defs>
                    <linearGradient id="monthlyTrendGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748B' }} />
                  <Tooltip formatter={(v) => `${v ?? 0}%`} />
                  <ReferenceLine y={75} stroke="#DC5252" strokeDasharray="4 4" />
                  <Area
                    type="monotone"
                    dataKey="percentage"
                    name="Monthly %"
                    stroke="#4F46E5"
                    strokeWidth={2.5}
                    fill="url(#monthlyTrendGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-slate-500">
                Monthly report data will populate as classes are conducted.
              </div>
            )}
          </div>
        </div>

        <div className="attendease-card rounded-2xl p-6 lg:col-span-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-indigo-100/70 pb-4">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-[#DC5252]">
                  <AlertTriangle className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="font-display text-base font-bold text-[#312E81]">
                    Attendance Shortage Check
                  </h2>
                  <p className="text-xs text-slate-500">Subjects currently under 75%</p>
                </div>
              </div>
              <span className="font-mono text-sm font-bold text-[#DC5252] tabular-nums">
                {shortageSubjects.length}
              </span>
            </div>

            {shortageSubjects.length === 0 ? (
              <div className="mt-6 flex items-center gap-3 rounded-xl bg-teal-50/70 p-4 text-sm text-teal-800">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-[#14B8A6]" />
                <span>All enrolled subjects satisfy the 75% minimum requirement.</span>
              </div>
            ) : (
              <div className="mt-4 divide-y divide-indigo-100/60">
                {shortageSubjects.map((sub) => (
                  <div key={sub.subjectId} className="py-3.5 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-[#312E81]">
                        <span className="font-mono text-xs text-slate-500">{sub.code}</span> ·{' '}
                        {sub.name}
                      </p>
                      <span className="font-mono text-sm font-bold text-[#DC5252] tabular-nums">
                        {sub.percentage.toFixed(1)}%
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      Attend <strong>{sub.classesNeededFor75}</strong> consecutive classes to
                      restore 75% eligibility.
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onNavigateSubjects}
            className="mt-6 w-full rounded-full border border-indigo-200 bg-[#EFF6FF] px-4 py-2.5 text-xs font-semibold text-[#4F46E5] hover:bg-[#EDE9FE] transition-colors cursor-pointer"
          >
            Inspect Subject-Wise Breakdown
          </button>
        </div>
      </div>

      {/* Weekly Table */}
      <div className="attendease-card overflow-hidden rounded-2xl">
        <div className="border-b border-indigo-100/70 px-6 py-4">
          <h2 className="font-display text-base font-bold text-[#312E81]">
            Weekly Attendance Ledger
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-indigo-100 bg-[#EFF6FF]/70 text-slate-600">
              <tr>
                <th className="px-6 py-3 font-semibold">Week</th>
                <th className="px-6 py-3 font-semibold text-right">Conducted</th>
                <th className="px-6 py-3 font-semibold text-right">Attended</th>
                <th className="px-6 py-3 font-semibold text-right">Missed</th>
                <th className="px-6 py-3 font-semibold text-right">On Leave</th>
                <th className="px-6 py-3 font-semibold text-right">Weekly %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-indigo-100/60">
              {dashboard.weeklySummary.map((w) => (
                <tr key={w.weekStart} className="hover:bg-[#EFF6FF]/50">
                  <td className="px-6 py-3 font-mono font-semibold text-[#312E81]">
                    {w.weekStart}
                  </td>
                  <td className="px-6 py-3 text-right font-mono tabular-nums">{w.conducted}</td>
                  <td className="px-6 py-3 text-right font-mono font-semibold text-[#0F766E] tabular-nums">
                    {w.attended}
                  </td>
                  <td className="px-6 py-3 text-right font-mono font-semibold text-[#DC5252] tabular-nums">
                    {w.missed}
                  </td>
                  <td className="px-6 py-3 text-right font-mono text-[#4F46E5] tabular-nums">
                    {w.onLeave}
                  </td>
                  <td className="px-6 py-3 text-right font-mono font-bold text-[#312E81] tabular-nums">
                    {w.percentage.toFixed(1)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
