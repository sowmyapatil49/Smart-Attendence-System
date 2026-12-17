import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Download,
  FileSpreadsheet,
  GraduationCap,
  Loader2,
  Search,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { AttendanceStatus, SearchedStudentRecord } from '../../types/attendease';
import { apiRequest } from '../../utils/api';
import { downloadCsvReport, downloadPdfReport } from '../../utils/exportReports';

interface StudentSearchPanelProps {
  initialQuery?: string;
}

export const StudentSearchPanel: React.FC<StudentSearchPanelProps> = ({
  initialQuery = '',
}) => {
  const { token } = useAuth();
  const [query, setQuery] = useState(initialQuery);
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [results, setResults] = useState<SearchedStudentRecord[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const executeSearch = useCallback(
    async (searchText: string) => {
      const trimmed = searchText.trim();
      if (!token) return;
      if (!trimmed) {
        setError('Please enter a student name or USN to search.');
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const res = await apiRequest<{ query: string; students: SearchedStudentRecord[] }>(
          `/api/students/search?q=${encodeURIComponent(trimmed)}`,
          { token }
        );
        setResults(res.students);
        setSubmittedQuery(trimmed);
        setHasSearched(true);
        setSelectedId(res.students.length > 0 ? res.students[0].studentId : null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to search student records.');
      } finally {
        setLoading(false);
      }
    },
    [token]
  );

  useEffect(() => {
    const trimmed = initialQuery.trim();
    if (trimmed) {
      setQuery(trimmed);
      executeSearch(trimmed);
    }
  }, [initialQuery, executeSearch]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeSearch(query);
  };

  const handleClear = () => {
    setQuery('');
    setSubmittedQuery('');
    setResults([]);
    setSelectedId(null);
    setHasSearched(false);
    setError(null);
  };

  const selectedStudent =
    results.find((r) => r.studentId === selectedId) || results[0] || null;

  const getStatusBadge = (band: AttendanceStatus, conducted: number) => {
    if (conducted === 0) {
      return (
        <span className="inline-flex rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-slate-600">
          NO CLASSES
        </span>
      );
    }
    if (band === AttendanceStatus.SAFE) {
      return (
        <span className="inline-flex rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-[#0F766E]">
          SAFE
        </span>
      );
    }
    if (band === AttendanceStatus.WARNING) {
      return (
        <span className="inline-flex rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-amber-700">
          WARNING
        </span>
      );
    }
    return (
      <span className="inline-flex rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-[#DC5252]">
        SHORTAGE
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Search Form */}
      <div className="attendease-card rounded-2xl p-6">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#312E81]">
              Student Attendance Search
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Search any registered student by full name or USN to inspect subject-wise and overall
              attendance records.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] px-3.5 py-1.5 text-xs font-semibold text-[#4F46E5] self-start sm:self-auto">
            <Users className="h-3.5 w-3.5" />
            <span>All Registered Students</span>
          </span>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter student name or USN (e.g., Aarav Sharma, 1MS23CS014, 4PM25CS154)..."
              aria-label="Search student by name or USN"
              className="w-full rounded-xl border border-slate-300 bg-[#EFF6FF]/60 py-2.5 pl-10 pr-9 text-sm text-[#312E81] focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/15"
            />
            {query && (
              <button
                type="button"
                onClick={handleClear}
                aria-label="Clear search"
                className="absolute right-3 top-2.5 rounded-md p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#4F46E5] px-6 py-2.5 text-xs font-semibold text-white shadow-sm shadow-[#4F46E5]/25 hover:bg-[#4338CA] disabled:opacity-60 transition-all cursor-pointer shrink-0"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Search className="h-4 w-4" />
            )}
            <span>{loading ? 'Searching...' : 'Search Student'}</span>
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
          <span>Status Legend:</span>
          <span className="font-semibold text-[#0F766E]">SAFE (85% and above)</span>
          <span aria-hidden="true">·</span>
          <span className="font-semibold text-amber-700">WARNING (75% to 84%)</span>
          <span aria-hidden="true">·</span>
          <span className="font-semibold text-[#DC5252]">SHORTAGE (Below 75%)</span>
        </div>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-[#DC5252]">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Empty / Not Found States */}
      {!hasSearched && !loading && (
        <div className="attendease-card rounded-2xl p-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EFF6FF] text-[#4F46E5]">
            <Search className="h-6 w-6" />
          </div>
          <h2 className="mt-4 font-display text-base font-bold text-[#312E81]">
            Look Up Any Student Record
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-600">
            Enter a student&apos;s full name, partial name, or University Seat Number (USN) above
            to view their complete attendance summary and subject-wise status.
          </p>
        </div>
      )}

      {hasSearched && !loading && results.length === 0 && (
        <div className="attendease-card rounded-2xl border border-rose-200/80 bg-rose-50/40 p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-[#DC5252]">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h2 className="mt-3 font-display text-lg font-bold text-[#312E81]">
            Student Not Found
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
            No registered student matched <strong className="text-[#312E81]">&ldquo;{submittedQuery}&rdquo;</strong>.
            Please verify the student&apos;s name or USN and try again.
          </p>
        </div>
      )}

      {/* Matching Selector (if multiple matches) */}
      {results.length > 1 && (
        <div className="attendease-card rounded-2xl p-4">
          <p className="text-xs font-semibold text-slate-600">
            {results.length} matching students found for &ldquo;{submittedQuery}&rdquo; — select one
            to view details:
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {results.map((st) => {
              const active = selectedStudent?.studentId === st.studentId;
              return (
                <button
                  key={st.studentId}
                  type="button"
                  onClick={() => setSelectedId(st.studentId)}
                  className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'border-[#4F46E5] bg-[#4F46E5] text-white shadow-sm'
                      : 'border-slate-200 bg-[#EFF6FF] text-[#312E81] hover:bg-[#EFF6FF]'
                  }`}
                >
                  <span className="font-mono">{st.usn}</span>
                  <span>·</span>
                  <span>{st.fullName}</span>
                  <span className="font-mono text-[11px] opacity-90">
                    ({st.overall.percentage.toFixed(1)}%)
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Selected Student Detailed Report */}
      {selectedStudent && (
        <div className="space-y-6">
          {/* Profile Banner + Summary Cards */}
          <div className="attendease-card rounded-2xl bg-gradient-to-r from-[#EFF6FF]/70 via-white to-[#EDE9FE]/60 p-6">
            <div className="flex flex-col justify-between gap-4 border-b border-slate-200/70 pb-5 sm:flex-row sm:items-center">
              <div className="flex items-start gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#4F46E5] to-[#8B5CF6] text-white shadow-sm">
                  <GraduationCap className="h-6 w-6" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="font-display text-xl font-bold text-[#312E81]">
                      {selectedStudent.fullName}
                    </h2>
                    {getStatusBadge(
                      selectedStudent.overall.statusBand,
                      selectedStudent.overall.totalConducted
                    )}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                    <span>
                      USN:{' '}
                      <strong className="font-mono text-[#4F46E5]">
                        {selectedStudent.usn}
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Branch: <strong className="text-[#312E81]">{selectedStudent.branch}</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Semester:{' '}
                      <strong className="font-mono text-[#312E81]">
                        {selectedStudent.semester} (Sec {selectedStudent.section})
                      </strong>
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
                <button
                  type="button"
                  onClick={() =>
                    downloadCsvReport(
                      `AttendEase_${selectedStudent.usn}_Attendance`,
                      [
                        'Code',
                        'Subject',
                        'Faculty',
                        'Total Classes Conducted',
                        'Classes Attended',
                        'Absent',
                        'On Leave',
                        'Attendance %',
                        'Status',
                      ],
                      selectedStudent.subjects.map((sub) => [
                        sub.code,
                        sub.name,
                        sub.facultyName,
                        sub.totalConducted,
                        sub.attended,
                        sub.absent,
                        sub.onLeave,
                        `${sub.percentage.toFixed(2)}%`,
                        sub.totalConducted === 0 ? 'NO CLASSES' : sub.statusBand,
                      ])
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#312E81] shadow-xs hover:bg-[#EFF6FF] cursor-pointer"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-[#14B8A6]" />
                  <span>Export CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadPdfReport({
                      filename: `AttendEase_${selectedStudent.usn}_Attendance`,
                      title: `${selectedStudent.fullName} (${selectedStudent.usn})`,
                      subtitle: `${selectedStudent.branch} · Semester ${selectedStudent.semester} Sec ${selectedStudent.section} · Overall: ${selectedStudent.overall.percentage.toFixed(
                        2
                      )}%`,
                      columns: [
                        'Code',
                        'Subject Name',
                        'Faculty',
                        'Conducted',
                        'Attended',
                        'Absent',
                        'Leave',
                        'Attendance %',
                        'Status',
                      ],
                      rows: selectedStudent.subjects.map((sub) => [
                        sub.code,
                        sub.name,
                        sub.facultyName,
                        sub.totalConducted,
                        sub.attended,
                        sub.absent,
                        sub.onLeave,
                        `${sub.percentage.toFixed(2)}%`,
                        sub.totalConducted === 0 ? 'NO CLASSES' : sub.statusBand,
                      ]),
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#4F46E5] px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#4338CA] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download PDF</span>
                </button>
              </div>
            </div>

            {/* KPI Grid */}
            <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-200/80 bg-white p-4">
                <p className="text-xs font-medium text-slate-500">Overall Attendance</p>
                <p
                  className={`mt-1.5 font-mono text-2xl font-bold tabular-nums ${
                    selectedStudent.overall.percentage >= 85
                      ? 'text-[#0F766E]'
                      : selectedStudent.overall.percentage >= 75
                      ? 'text-amber-700'
                      : 'text-[#DC5252]'
                  }`}
                >
                  {selectedStudent.overall.percentage.toFixed(2)}%
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {selectedStudent.overall.totalConducted === 0
                    ? 'No classes conducted yet'
                    : `Status: ${selectedStudent.overall.statusBand}`}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-white p-4">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>Total Conducted</span>
                  <BookOpen className="h-3.5 w-3.5 text-[#4F46E5]" />
                </div>
                <p className="mt-1.5 font-mono text-2xl font-bold text-[#312E81] tabular-nums">
                  {selectedStudent.overall.totalConducted}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Across {selectedStudent.subjects.length} subjects
                </p>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-white p-4">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>Classes Attended</span>
                  <UserCheck className="h-3.5 w-3.5 text-[#14B8A6]" />
                </div>
                <p className="mt-1.5 font-mono text-2xl font-bold text-[#0F766E] tabular-nums">
                  {selectedStudent.overall.attended}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Includes {selectedStudent.overall.late} late entries
                </p>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-white p-4">
                <p className="text-xs font-medium text-slate-500">Absent / Leave</p>
                <p className="mt-1.5 font-mono text-2xl font-bold text-[#DC5252] tabular-nums">
                  {selectedStudent.overall.absent}
                  <span className="ml-1.5 text-xs font-normal text-slate-500">
                    ({selectedStudent.overall.onLeave} leave)
                  </span>
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Leaves excluded from attended credit
                </p>
              </div>
            </div>
          </div>

          {/* Subject-Wise Attendance Table */}
          <div className="attendease-card overflow-hidden rounded-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-6 py-4">
              <div>
                <h3 className="font-display text-base font-bold text-[#312E81]">
                  Subject-Wise Attendance Breakdown
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedStudent.fullName} ({selectedStudent.usn}) · {selectedStudent.branch} ·
                  Semester {selectedStudent.semester}
                </p>
              </div>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {selectedStudent.subjects.length} enrolled subjects
              </span>
            </div>

            {selectedStudent.subjects.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No enrolled subjects found for this student yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-[#EFF6FF] text-slate-600">
                    <tr>
                      <th className="px-6 py-3 font-semibold">Subject</th>
                      <th className="px-6 py-3 font-semibold">Faculty</th>
                      <th className="px-6 py-3 font-semibold text-right">Total Conducted</th>
                      <th className="px-6 py-3 font-semibold text-right">Attended</th>
                      <th className="px-6 py-3 font-semibold text-right">Absent</th>
                      <th className="px-6 py-3 font-semibold text-right">Subject %</th>
                      <th className="px-6 py-3 font-semibold text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedStudent.subjects.map((sub) => (
                      <tr key={sub.subjectId} className="hover:bg-[#EFF6FF]/35">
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
                          {getStatusBadge(sub.statusBand, sub.totalConducted)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
