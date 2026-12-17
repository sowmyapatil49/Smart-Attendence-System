import React, { useEffect, useState } from 'react';
import {
  Download,
  Eye,
  FileSpreadsheet,
  Filter,
  Loader2,
  Search,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { AttendanceLogItem, AttendanceStatus, SubjectSummary } from '../../types/attendease';
import { apiRequest } from '../../utils/api';
import { downloadCsvReport, downloadPdfReport } from '../../utils/exportReports';

export type SubjectStatusTier = 'ALL' | 'BELOW75' | '75TO84' | '85PLUS';

interface SubjectWiseViewProps {
  studentName: string;
  usn: string;
  initialSubjects: SubjectSummary[];
  globalSearchQuery: string;
  initialStatusTier?: SubjectStatusTier;
}

export const SubjectWiseView: React.FC<SubjectWiseViewProps> = ({
  studentName,
  usn,
  initialSubjects,
  globalSearchQuery,
  initialStatusTier = 'ALL',
}) => {
  const { token } = useAuth();
  const [subjectId, setSubjectId] = useState<string>('');
  const [semesterFilter, setSemesterFilter] = useState<string>('');
  const [month, setMonth] = useState<string>('');
  const [date, setDate] = useState<string>('');
  const [statusTier, setStatusTier] = useState<SubjectStatusTier>(initialStatusTier);
  const [localSearch, setLocalSearch] = useState<string>(globalSearchQuery);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [subjectStats, setSubjectStats] = useState<SubjectSummary[]>(initialSubjects);
  const [records, setRecords] = useState<AttendanceLogItem[]>([]);

  useEffect(() => {
    setLocalSearch(globalSearchQuery);
  }, [globalSearchQuery]);

  useEffect(() => {
    setStatusTier(initialStatusTier);
  }, [initialStatusTier]);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    setLoadError(null);
    const params = new URLSearchParams();
    if (subjectId) params.set('subjectId', subjectId);
    if (month) params.set('month', month);
    if (date) params.set('date', date);

    apiRequest<{ subjectStats: SubjectSummary[]; records: AttendanceLogItem[] }>(
      `/api/student/attendance?${params.toString()}`,
      { token }
    )
      .then((res) => {
        setSubjectStats(res.subjectStats);
        setRecords(res.records);
      })
      .catch((err) => {
        setLoadError(err instanceof Error ? err.message : 'Unable to load subject attendance.');
      })
      .finally(() => setLoading(false));
  }, [token, subjectId, month, date, initialSubjects]);

  const availableSemesters = Array.from(
    new Set(
      initialSubjects
        .map((s) => s.semester)
        .filter((v): v is number => typeof v === 'number')
    )
  ).sort((a, b) => a - b);

  const q = localSearch.trim().toLowerCase();
  const visibleSubjects = subjectStats.filter((s) => {
    if (semesterFilter && s.semester !== Number(semesterFilter)) return false;
    if (statusTier === 'BELOW75' && !(s.totalConducted > 0 && s.percentage < 75)) return false;
    if (statusTier === '75TO84' && !(s.totalConducted > 0 && s.percentage >= 75 && s.percentage < 85)) {
      return false;
    }
    if (statusTier === '85PLUS' && !(s.totalConducted > 0 && s.percentage >= 85)) return false;
    if (
      q &&
      !s.code.toLowerCase().includes(q) &&
      !s.name.toLowerCase().includes(q) &&
      !s.facultyName.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  const visibleSubjectIds = new Set(visibleSubjects.map((s) => s.subjectId));
  const visibleRecords = records.filter((r) => {
    if ((semesterFilter || statusTier !== 'ALL') && r.subjectId && !visibleSubjectIds.has(r.subjectId)) {
      return false;
    }
    if (
      q &&
      !r.subjectCode.toLowerCase().includes(q) &&
      !r.subjectName.toLowerCase().includes(q) &&
      !r.status.toLowerCase().includes(q) &&
      !r.date.includes(q)
    ) {
      return false;
    }
    return true;
  });

  const handleExportCsv = () => {
    downloadCsvReport(
      `AttendEase_${usn}_Subjects`,
      [
        'Code',
        'Subject Name',
        'Faculty',
        'Conducted',
        'Attended',
        'Absent',
        'Approved Leave',
        'Percentage',
      ],
      visibleSubjects.map((s) => [
        s.code,
        s.name,
        s.facultyName,
        s.totalConducted,
        s.attended,
        s.absent,
        s.onLeave,
        `${s.percentage.toFixed(2)}%`,
      ])
    );
  };

  const handleExportPdf = () => {
    setDownloadingPdf(true);
    setTimeout(() => {
      downloadPdfReport({
        filename: `AttendEase_${usn}_Subject_Report`,
        title: `${studentName} (${usn})`,
        subtitle: 'Subject-Wise Attendance Summary',
        columns: [
          'Code',
          'Subject',
          'Faculty',
          'Conducted',
          'Attended',
          'Absent',
          'Leave',
          'Attendance %',
          'Standing',
        ],
        rows: visibleSubjects.map((s) => [
          s.code,
          s.name,
          s.facultyName,
          s.totalConducted,
          s.attended,
          s.absent,
          s.onLeave,
          `${s.percentage.toFixed(2)}%`,
          s.totalConducted === 0
            ? 'No Classes'
            : s.statusBand === AttendanceStatus.SAFE
            ? 'Safe (85%+)'
            : s.statusBand === AttendanceStatus.WARNING
            ? 'Warning (75-84%)'
            : 'Shortage (<75%)',
        ]),
      });
      setDownloadingPdf(false);
    }, 250);
  };

  const handleViewDetails = (id: number) => {
    setSubjectId(String(id));
    setTimeout(() => {
      const el = document.getElementById('subject-session-logs');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const renderStatusPill = (statusBand: AttendanceStatus, total: number) => {
    if (total === 0) {
      return (
        <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
          NO CLASSES
        </span>
      );
    }
    if (statusBand === AttendanceStatus.SAFE) {
      return (
        <span className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[11px] font-bold text-[#0F766E]">
          SAFE (85%+)
        </span>
      );
    }
    if (statusBand === AttendanceStatus.WARNING) {
      return (
        <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
          WARNING (75–84%)
        </span>
      );
    }
    return (
      <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-[#DC5252]">
        SHORTAGE (&lt;75%)
      </span>
    );
  };

  const barClass = (statusBand: AttendanceStatus) => {
    if (statusBand === AttendanceStatus.SAFE) return 'bg-[#14B8A6]';
    if (statusBand === AttendanceStatus.WARNING) return 'bg-[#F59E0B]';
    return 'bg-[#DC5252]';
  };

  const tierTabs: { id: SubjectStatusTier; label: string; activeClass: string }[] = [
    {
      id: 'ALL',
      label: `All Subjects (${subjectStats.length})`,
      activeClass: 'bg-[#4F46E5] text-white border-[#4F46E5]',
    },
    {
      id: 'BELOW75',
      label: `Below 75% (${subjectStats.filter((s) => s.totalConducted > 0 && s.percentage < 75).length})`,
      activeClass: 'bg-[#DC5252] text-white border-[#DC5252]',
    },
    {
      id: '75TO84',
      label: `75–84% (${subjectStats.filter((s) => s.totalConducted > 0 && s.percentage >= 75 && s.percentage < 85).length})`,
      activeClass: 'bg-[#F59E0B] text-white border-[#F59E0B]',
    },
    {
      id: '85PLUS',
      label: `85% and Above (${subjectStats.filter((s) => s.totalConducted > 0 && s.percentage >= 85).length})`,
      activeClass: 'bg-[#14B8A6] text-white border-[#14B8A6]',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#312E81]">
            Subject-Wise Attendance
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Teal: 85% and above · Amber: 75%–84% · Soft Red: Below 75%
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-white px-4 py-2 text-xs font-semibold text-[#312E81] shadow-sm hover:bg-[#EFF6FF] transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="h-4 w-4 text-[#14B8A6]" />
            <span>Download CSV</span>
          </button>
          <button
            type="button"
            disabled={downloadingPdf}
            onClick={handleExportPdf}
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-70 transition-all cursor-pointer"
          >
            {downloadingPdf ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span>{downloadingPdf ? 'Preparing PDF...' : 'Download PDF'}</span>
          </button>
        </div>
      </div>

      {/* Filters & 4-Tier Standing Bar */}
      <div className="attendease-card space-y-3 rounded-2xl p-4">
        <div className="flex flex-wrap items-center gap-2">
          {tierTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusTier(tab.id)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                statusTier === tab.id
                  ? tab.activeClass
                  : 'border-indigo-100 bg-[#EFF6FF]/60 text-slate-600 hover:bg-[#EDE9FE]/70 hover:text-[#312E81]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Search subject, code, faculty..."
              className="w-full rounded-xl border border-indigo-100 bg-[#EFF6FF]/60 py-2 pl-9 pr-3 text-xs focus:border-[#4F46E5] focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={semesterFilter}
            onChange={(e) => {
              const nextSem = e.target.value;
              setSemesterFilter(nextSem);
              if (
                nextSem &&
                subjectId &&
                !initialSubjects.some(
                  (s) => String(s.subjectId) === subjectId && s.semester === Number(nextSem)
                )
              ) {
                setSubjectId('');
              }
            }}
            className="rounded-xl border border-indigo-100 bg-white px-3 py-2 text-xs text-[#312E81] focus:border-[#4F46E5] focus:outline-none"
          >
            <option value="">All Semesters</option>
            {availableSemesters.map((sem) => (
              <option key={sem} value={String(sem)}>
                Semester {sem}
              </option>
            ))}
          </select>

          <select
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            className="rounded-xl border border-indigo-100 bg-white px-3 py-2 text-xs text-[#312E81] focus:border-[#4F46E5] focus:outline-none"
          >
            <option value="">All Subjects</option>
            {initialSubjects
              .filter((s) => !semesterFilter || s.semester === Number(semesterFilter))
              .map((s) => (
                <option key={s.subjectId} value={String(s.subjectId)}>
                  {s.code} — {s.name}
                </option>
              ))}
          </select>

          <input
            type="month"
            value={month}
            onChange={(e) => {
              setMonth(e.target.value);
              if (e.target.value) setDate('');
            }}
            aria-label="Filter by month"
            className="rounded-xl border border-indigo-100 px-3 py-2 text-xs focus:border-[#4F46E5] focus:outline-none"
          />

          <div className="flex items-center gap-2">
            <input
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                if (e.target.value) setMonth('');
              }}
              aria-label="Filter by specific date"
              className="w-full rounded-xl border border-indigo-100 px-3 py-2 text-xs focus:border-[#4F46E5] focus:outline-none"
            />
            {(subjectId || semesterFilter || month || date || localSearch || statusTier !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setSubjectId('');
                  setSemesterFilter('');
                  setMonth('');
                  setDate('');
                  setStatusTier('ALL');
                  setLocalSearch('');
                }}
                className="rounded-xl border border-indigo-200 px-2.5 py-2 text-xs font-semibold text-[#4F46E5] hover:bg-[#EFF6FF] cursor-pointer shrink-0"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {loadError && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-[#DC5252]">
          {loadError}
        </div>
      )}

      {/* Subject Progress Cards */}
      {visibleSubjects.length === 0 ? (
        <div className="attendease-card rounded-2xl p-8 text-center text-sm text-slate-500">
          No subjects match the selected filters. Try clearing your filter options.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {visibleSubjects.map((sub) => (
            <div
              key={sub.subjectId}
              className="attendease-card rounded-2xl p-6 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    <span className="font-mono font-semibold text-[#4F46E5]">{sub.code}</span>
                    {sub.semester ? ` · Sem ${sub.semester}` : ''}
                    <span aria-hidden="true"> · </span>
                    <span>{sub.facultyName}</span>
                  </p>
                  <h3 className="mt-1 font-display text-lg font-bold text-[#312E81]">
                    {sub.name}
                  </h3>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-mono text-2xl font-bold text-[#312E81] tabular-nums">
                    {sub.percentage.toFixed(1)}%
                  </p>
                  <div className="mt-1">{renderStatusPill(sub.statusBand, sub.totalConducted)}</div>
                </div>
              </div>

              <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-[#EFF6FF]">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${barClass(
                    sub.statusBand
                  )}`}
                  style={{ width: `${Math.min(100, sub.percentage)}%` }}
                />
              </div>

              <div className="mt-4 grid grid-cols-4 gap-2 border-t border-indigo-100/70 pt-4 text-center text-xs">
                <div>
                  <p className="text-slate-500">Conducted</p>
                  <p className="mt-0.5 font-mono font-semibold text-[#312E81] tabular-nums">
                    {sub.totalConducted}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Attended</p>
                  <p className="mt-0.5 font-mono font-semibold text-[#0F766E] tabular-nums">
                    {sub.attended}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Absent</p>
                  <p className="mt-0.5 font-mono font-semibold text-[#DC5252] tabular-nums">
                    {sub.absent}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Leave</p>
                  <p className="mt-0.5 font-mono font-semibold text-[#4F46E5] tabular-nums">
                    {sub.onLeave}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-indigo-100/70 pt-3">
                <span className="text-[11px] text-slate-500">
                  {sub.totalConducted === 0
                    ? 'No sessions conducted yet'
                    : sub.statusBand === AttendanceStatus.SHORTAGE
                    ? `Attend +${sub.classesNeededFor75} consecutive to reach 75%`
                    : `${sub.safeSkipsFor75} safe skips above 75%`}
                </span>
                <button
                  type="button"
                  onClick={() => handleViewDetails(sub.subjectId)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] px-3.5 py-1.5 text-xs font-semibold text-[#4F46E5] hover:bg-[#EDE9FE] transition-colors cursor-pointer"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>View Detailed Attendance</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Subject-Wise Summary Table */}
      {visibleSubjects.length > 0 && (
        <div className="attendease-card overflow-hidden rounded-2xl">
          <div className="flex items-center justify-between border-b border-indigo-100/70 px-6 py-4">
            <h2 className="font-display text-base font-bold text-[#312E81]">
              Subject-Wise Attendance Table
            </h2>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {visibleSubjects.length} subjects
            </span>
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
                {visibleSubjects.map((sub) => (
                  <tr key={`tbl-${sub.subjectId}`} className="hover:bg-[#EFF6FF]/50">
                    <td className="px-6 py-3">
                      <span className="font-mono font-semibold text-[#4F46E5]">{sub.code}</span>
                      <span className="ml-2 font-semibold text-[#312E81]">{sub.name}</span>
                    </td>
                    <td className="px-6 py-3 text-slate-600">{sub.facultyName}</td>
                    <td className="px-6 py-3 text-right font-mono font-semibold text-[#312E81] tabular-nums">
                      {sub.totalConducted}
                    </td>
                    <td className="px-6 py-3 text-right font-mono font-semibold text-[#0F766E] tabular-nums">
                      {sub.attended}
                    </td>
                    <td className="px-6 py-3 text-right font-mono font-semibold text-[#DC5252] tabular-nums">
                      {sub.absent}
                    </td>
                    <td className="px-6 py-3 text-right font-mono font-bold text-[#312E81] tabular-nums">
                      {sub.percentage.toFixed(2)}%
                    </td>
                    <td className="px-6 py-3 text-center">
                      {renderStatusPill(sub.statusBand, sub.totalConducted)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detailed Session Log */}
      <div id="subject-session-logs" className="attendease-card overflow-hidden rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-indigo-100/70 px-6 py-4">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-[#4F46E5]" />
            <h2 className="font-display text-base font-bold text-[#312E81]">
              Detailed Session-by-Session Records
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {subjectId && (
              <button
                type="button"
                onClick={() => setSubjectId('')}
                className="rounded-full bg-[#EFF6FF] px-3 py-1 text-xs font-semibold text-[#4F46E5] hover:bg-[#EDE9FE] transition-colors cursor-pointer"
              >
                Show All Subjects
              </button>
            )}
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {loading ? 'Refreshing...' : `${visibleRecords.length} entries`}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-indigo-100 bg-[#EFF6FF]/70 text-slate-600">
              <tr>
                <th className="px-6 py-3 font-semibold">Date</th>
                <th className="px-6 py-3 font-semibold">Time Slot</th>
                <th className="px-6 py-3 font-semibold">Subject</th>
                <th className="px-6 py-3 font-semibold">Status</th>
                <th className="px-6 py-3 font-semibold">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-indigo-100/60">
              {visibleRecords.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-500">
                    No attendance sessions match the selected filters.
                  </td>
                </tr>
              ) : (
                visibleRecords.map((rec) => (
                  <tr key={rec.id} className="hover:bg-[#EFF6FF]/50">
                    <td className="px-6 py-3 font-mono text-[#312E81] tabular-nums">{rec.date}</td>
                    <td className="px-6 py-3 font-mono text-slate-600 tabular-nums">
                      {rec.sessionSlot}
                    </td>
                    <td className="px-6 py-3 font-medium text-[#312E81]">
                      <span className="font-mono text-[#4F46E5]">{rec.subjectCode}</span> ·{' '}
                      {rec.subjectName}
                    </td>
                    <td className="px-6 py-3">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          rec.status === 'PRESENT'
                            ? 'border-teal-200 bg-teal-50 text-[#0F766E]'
                            : rec.status === 'LATE'
                            ? 'border-amber-200 bg-amber-50 text-amber-700'
                            : rec.status === 'ON_LEAVE'
                            ? 'border-indigo-200 bg-[#EFF6FF] text-[#4F46E5]'
                            : 'border-rose-200 bg-rose-50 text-[#DC5252]'
                        }`}
                      >
                        {rec.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-6 py-3 text-slate-500">{rec.remarks || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
