import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { AttendanceLogItem } from '../../types/attendease';
import { apiRequest } from '../../utils/api';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const AttendanceCalendarView: React.FC = () => {
  const { token } = useAuth();
  const [viewMonth, setViewMonth] = useState<string>('2026-12');
  const [records, setRecords] = useState<AttendanceLogItem[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>('2026-12-04');
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    setLoadError(null);
    apiRequest<{ records: AttendanceLogItem[] }>(
      `/api/student/attendance?month=${encodeURIComponent(viewMonth)}`,
      { token }
    )
      .then((res) => setRecords(res.records))
      .catch((err) => {
        setLoadError(err instanceof Error ? err.message : 'Unable to load calendar records.');
      })
      .finally(() => setLoading(false));
  }, [token, viewMonth]);

  const recordsByDate = useMemo(() => {
    const map = new Map<string, AttendanceLogItem[]>();
    for (const r of records) {
      const list = map.get(r.date) || [];
      list.push(r);
      map.set(r.date, list);
    }
    return map;
  }, [records]);

  const [yearNum, monthNum] = viewMonth.split('-').map(Number);
  const firstDay = new Date(Date.UTC(yearNum, monthNum - 1, 1));
  const daysInMonth = new Date(Date.UTC(yearNum, monthNum, 0)).getUTCDate();
  const startWeekday = firstDay.getUTCDay();

  const shiftMonth = (delta: number) => {
    const d = new Date(Date.UTC(yearNum, monthNum - 1 + delta, 1));
    const next = d.toISOString().slice(0, 7);
    setViewMonth(next);
    setSelectedDate(`${next}-01`);
  };

  const monthTitle = firstDay.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  const dayPriorityColor = (dayRecs: AttendanceLogItem[] | undefined): string => {
    if (!dayRecs || dayRecs.length === 0) {
      return 'bg-[#EFF6FF]/65 text-slate-400 border-slate-200/70';
    }
    const statuses = new Set(dayRecs.map((r) => r.status));
    if (statuses.has('ABSENT')) return 'bg-rose-50 text-[#DC5252] border-rose-200';
    if (statuses.has('ON_LEAVE')) return 'bg-[#EFF6FF] text-[#4F46E5] border-[#4F46E5]/30';
    if (statuses.has('LATE')) return 'bg-amber-50 text-amber-700 border-amber-200';
    return 'bg-teal-50 text-[#0F766E] border-teal-200';
  };

  const dayDotColor = (status: string): string => {
    if (status === 'PRESENT') return 'bg-[#14B8A6]';
    if (status === 'ABSENT') return 'bg-[#DC5252]';
    if (status === 'LATE') return 'bg-[#F59E0B]';
    if (status === 'ON_LEAVE') return 'bg-[#4F46E5]';
    return 'bg-slate-300';
  };

  const selectedRecords = recordsByDate.get(selectedDate) || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#312E81]">
            Attendance Calendar
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Select any date to view class-by-class attendance statuses and holiday/no-class days.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-[#312E81] shadow-sm">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#14B8A6]" />
            Present
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#DC5252]" />
            Absent
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B]" />
            Late
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#4F46E5]" />
            Approved Leave
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
            Holiday / No Class
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="attendease-card rounded-2xl p-6 lg:col-span-8">
          <div className="flex items-center justify-between pb-4">
            <h2 className="font-display text-lg font-bold text-[#312E81]">{monthTitle}</h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
                className="rounded-full border border-slate-200 bg-white p-2 text-[#312E81] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
                className="rounded-full border border-slate-200 bg-white p-2 text-[#312E81] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 pb-2 text-center text-xs font-semibold text-slate-500">
            {WEEKDAYS.map((w) => (
              <div key={w}>{w}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-2">
            {Array.from({ length: startWeekday }).map((_, idx) => (
              <div key={`empty-${idx}`} className="h-16 rounded-xl bg-[#EFF6FF]/50 sm:h-20" />
            ))}

            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const iso = `${viewMonth}-${String(day).padStart(2, '0')}`;
              const dayRecs = recordsByDate.get(iso);
              const isSelected = selectedDate === iso;

              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => setSelectedDate(iso)}
                  className={`flex h-16 flex-col justify-between rounded-xl border p-2 text-left transition-all duration-150 sm:h-20 cursor-pointer ${dayPriorityColor(
                    dayRecs
                  )} ${
                    isSelected
                      ? 'ring-2 ring-[#4F46E5] ring-offset-1 shadow-sm'
                      : 'hover:-translate-y-0.5'
                  }`}
                >
                  <span className="font-mono text-xs font-bold tabular-nums">{day}</span>
                  {dayRecs && dayRecs.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                      {dayRecs.slice(0, 4).map((r) => (
                        <span
                          key={r.id}
                          title={`${r.subjectCode}: ${r.status}`}
                          className={`h-2 w-2 rounded-full ${dayDotColor(r.status)}`}
                        />
                      ))}
                    </div>
                  ) : (
                    <span className="text-[10px] text-slate-400">—</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="attendease-card rounded-2xl p-6 lg:col-span-4">
          <div className="border-b border-slate-100 pb-4">
            <p className="text-xs font-medium text-slate-500">Selected Date Details</p>
            <h3 className="mt-1 font-mono text-lg font-bold text-[#312E81] tabular-nums">
              {selectedDate}
            </h3>
          </div>

          {loading ? (
            <p className="mt-6 text-xs text-slate-500">Loading date records...</p>
          ) : loadError ? (
            <div className="mt-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-[#DC5252]">
              {loadError}
            </div>
          ) : selectedRecords.length === 0 ? (
            <div className="mt-6 rounded-xl bg-[#EFF6FF]/65 p-4 text-xs text-slate-600">
              No classes recorded on this date (holiday, weekend, or unscheduled day).
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {selectedRecords.map((rec) => (
                <div key={rec.id} className="py-3.5 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#4F46E5]">
                      {rec.subjectCode}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        rec.status === 'PRESENT'
                          ? 'border-teal-200 bg-teal-50 text-[#0F766E]'
                          : rec.status === 'LATE'
                          ? 'border-amber-200 bg-amber-50 text-amber-700'
                          : rec.status === 'ON_LEAVE'
                          ? 'border-[#4F46E5]/25 bg-[#EFF6FF] text-[#4F46E5]'
                          : 'border-rose-200 bg-rose-50 text-[#DC5252]'
                      }`}
                    >
                      {rec.status.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-[#312E81]">{rec.subjectName}</p>
                  <p className="mt-0.5 font-mono text-xs text-slate-500">{rec.sessionSlot}</p>
                  {rec.remarks && <p className="mt-1.5 text-xs text-slate-600">{rec.remarks}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
