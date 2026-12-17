import React, { useEffect, useState } from 'react';
import { Calculator, CheckCircle2, Info, Target, TrendingDown, TrendingUp } from 'lucide-react';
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
import { AttendanceStatus, SubjectSummary } from '../../types/attendease';

interface SmartCalculatorViewProps {
  overallAttended: number;
  overallConducted: number;
  subjects: SubjectSummary[];
}

function calcPct(attended: number, conducted: number): number {
  if (conducted <= 0) return 0;
  return (attended / conducted) * 100;
}

function neededForTarget(attended: number, conducted: number, target: number): number {
  if (conducted <= 0) return target > 0 ? 1 : 0;
  if (calcPct(attended, conducted) >= target) return 0;
  const r = target / 100;
  if (r >= 1) return Infinity;
  return Math.max(0, Math.ceil((r * conducted - attended) / (1 - r)));
}

function safeSkips(attended: number, conducted: number, minPct: number): number {
  if (conducted <= 0 || calcPct(attended, conducted) < minPct) return 0;
  const r = minPct / 100;
  return Math.max(0, Math.floor(attended / r - conducted));
}

function ProgressRing({
  percentage,
  label,
  sublabel,
  accent,
}: {
  percentage: number;
  label: string;
  sublabel: string;
  accent: string;
}) {
  const clamped = Math.min(100, Math.max(0, percentage));
  const r = 38;
  const circ = 2 * Math.PI * r;
  const offset = circ - (clamped / 100) * circ;

  return (
    <div className="flex items-center gap-3.5 rounded-2xl border border-indigo-100 bg-white/90 p-3.5">
      <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
        <svg className="h-24 w-24 -rotate-90" viewBox="0 0 96 96">
          <circle cx="48" cy="48" r={r} stroke="#EFF6FF" strokeWidth="8" fill="none" />
          <circle
            cx="48"
            cy="48"
            r={r}
            stroke={accent}
            strokeWidth="8"
            strokeLinecap="round"
            fill="none"
            strokeDasharray={circ}
            strokeDashoffset={offset}
            className="transition-all duration-500"
          />
        </svg>
        <span className="absolute font-mono text-sm font-bold text-[#312E81] tabular-nums">
          {clamped.toFixed(1)}%
        </span>
      </div>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-[#312E81]">{label}</p>
        <p className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">{sublabel}</p>
      </div>
    </div>
  );
}

export const SmartCalculatorView: React.FC<SmartCalculatorViewProps> = ({
  overallAttended,
  overallConducted,
  subjects,
}) => {
  const [selectedSource, setSelectedSource] = useState<string>('overall');
  const [attended, setAttended] = useState<number>(overallAttended);
  const [conducted, setConducted] = useState<number>(overallConducted);
  const [targetPct, setTargetPct] = useState<number>(75);
  const [upcomingAttend, setUpcomingAttend] = useState<number>(5);
  const [upcomingMiss, setUpcomingMiss] = useState<number>(0);

  useEffect(() => {
    if (selectedSource === 'overall') {
      setAttended(overallAttended);
      setConducted(overallConducted);
    } else {
      const sub = subjects.find((s) => String(s.subjectId) === selectedSource);
      if (sub) {
        setAttended(sub.attended);
        setConducted(sub.totalConducted);
      }
    }
  }, [selectedSource, overallAttended, overallConducted, subjects]);

  const handleSourceChange = (val: string) => {
    setSelectedSource(val);
    if (val === 'overall') {
      setAttended(overallAttended);
      setConducted(overallConducted);
    } else {
      const sub = subjects.find((s) => String(s.subjectId) === val);
      if (sub) {
        setAttended(sub.attended);
        setConducted(sub.totalConducted);
      }
    }
  };

  const safeConducted = Math.max(0, conducted);
  const safeAttended = Math.min(safeConducted, Math.max(0, attended));
  const currentPct = calcPct(safeAttended, safeConducted);
  const currentStatus: AttendanceStatus =
    currentPct >= 85
      ? AttendanceStatus.SAFE
      : currentPct >= 75
      ? AttendanceStatus.WARNING
      : AttendanceStatus.SHORTAGE;

  const customNeed = neededForTarget(safeAttended, safeConducted, targetPct);
  const customSkips = safeSkips(safeAttended, safeConducted, targetPct);
  const targetMet = currentPct >= targetPct;

  const projConducted = safeConducted + upcomingAttend + upcomingMiss;
  const projAttended = safeAttended + upcomingAttend;
  const projPct = calcPct(projAttended, projConducted);

  const chartData = [
    { label: 'Current', pct: Number(currentPct.toFixed(1)) },
    { label: 'Projected', pct: Number(projPct.toFixed(1)) },
    { label: 'Attend +5', pct: Number(calcPct(safeAttended + 5, safeConducted + 5).toFixed(1)) },
    { label: 'Miss +3', pct: Number(calcPct(safeAttended, safeConducted + 3).toFixed(1)) },
  ];

  const ringColor = (p: number) => (p >= 85 ? '#14B8A6' : p >= 75 ? '#F59E0B' : '#DC5252');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#312E81]">
          Smart Attendance Calculator &amp; Recovery Planner
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Formula: Attendance Percentage = (Classes Attended ÷ Total Classes Conducted) × 100
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Inputs Card */}
        <div className="attendease-card rounded-2xl p-6 lg:col-span-5 space-y-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#4F46E5]">
              <Calculator className="h-4 w-4" />
            </span>
            <h2 className="font-display text-base font-bold text-[#312E81]">
              Attendance Parameters
            </h2>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#312E81]">
              Import From Live Record
            </label>
            <select
              value={selectedSource}
              onChange={(e) => handleSourceChange(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-indigo-100 bg-white px-3.5 py-2.5 text-sm text-[#312E81] focus:border-[#4F46E5] focus:outline-none"
            >
              <option value="overall">
                Overall Semester Attendance ({overallAttended}/{overallConducted})
              </option>
              {subjects.map((s) => (
                <option key={s.subjectId} value={String(s.subjectId)}>
                  {s.code} — {s.name} ({s.attended}/{s.totalConducted})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#312E81]">
                Classes Attended
              </label>
              <input
                type="number"
                min={0}
                max={safeConducted}
                value={safeAttended}
                onChange={(e) => setAttended(Math.max(0, Number(e.target.value)))}
                className="mt-1.5 w-full rounded-xl border border-indigo-100 px-3.5 py-2.5 font-mono text-sm tabular-nums focus:border-[#4F46E5] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#312E81]">
                Total Conducted
              </label>
              <input
                type="number"
                min={0}
                value={safeConducted}
                onChange={(e) => setConducted(Math.max(0, Number(e.target.value)))}
                className="mt-1.5 w-full rounded-xl border border-indigo-100 px-3.5 py-2.5 font-mono text-sm tabular-nums focus:border-[#4F46E5] focus:outline-none"
              />
            </div>
          </div>

          {/* Target Percentage Selector */}
          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[#312E81]">
                Target Attendance Percentage
              </label>
              <span className="font-mono text-sm font-bold text-[#6D28D9] tabular-nums">
                {targetPct}%
              </span>
            </div>
            <input
              type="range"
              min={50}
              max={95}
              value={targetPct}
              onChange={(e) => setTargetPct(Number(e.target.value))}
              className="mt-2 w-full accent-[#8B5CF6]"
            />
            <div className="mt-2 flex flex-wrap gap-2">
              {[75, 80, 85, 90].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setTargetPct(preset)}
                  className={`rounded-full px-3 py-1 font-mono text-xs font-semibold transition-colors cursor-pointer ${
                    targetPct === preset
                      ? 'bg-[#8B5CF6] text-white'
                      : 'bg-[#EFF6FF] text-slate-700 hover:bg-[#EDE9FE]'
                  }`}
                >
                  {preset}%
                </button>
              ))}
            </div>
          </div>

          {/* Royal Indigo Result Card */}
          <div className="rounded-2xl bg-gradient-to-br from-[#1E1B4B] via-[#312E81] to-[#4338CA] p-5 text-white shadow-md">
            <p className="text-xs text-indigo-200">Current Calculated Attendance</p>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="font-mono text-4xl font-bold tabular-nums">
                {currentPct.toFixed(2)}%
              </span>
              <span className="font-mono text-xs text-indigo-200 tabular-nums">
                {safeAttended} / {safeConducted} classes
              </span>
            </div>
            <p className="mt-2 text-xs text-indigo-100">
              {currentStatus === AttendanceStatus.SAFE
                ? 'SAFE standing (85% and above).'
                : currentStatus === AttendanceStatus.WARNING
                ? 'WARNING band (75%–84%). Maintain steady attendance.'
                : 'SHORTAGE (<75% mandatory threshold). Focus on consecutive lectures.'}
            </p>
          </div>
        </div>

        {/* Right Breakdown & Projections */}
        <div className="attendease-card rounded-2xl p-6 lg:col-span-7 space-y-5">
          {/* Dual Progress Rings Comparison */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <ProgressRing
              percentage={currentPct}
              label="Current Standing"
              sublabel={`${safeAttended} / ${safeConducted} classes`}
              accent={ringColor(currentPct)}
            />
            <ProgressRing
              percentage={projPct}
              label="Projected After Plan"
              sublabel={`${projAttended} / ${projConducted} classes`}
              accent={ringColor(projPct)}
            />
          </div>

          {/* Custom Target Spotlight */}
          <div className="rounded-2xl border border-[#8B5CF6]/25 bg-gradient-to-r from-[#EDE9FE]/70 to-[#EFF6FF]/70 p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#8B5CF6] text-white">
                  <Target className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-[#6D28D9]">
                    Selected Target: {targetPct}%
                  </p>
                  <h3 className="font-display text-lg font-bold text-[#312E81]">
                    {targetMet
                      ? `Safe to miss up to ${customSkips} ${
                          customSkips === 1 ? 'class' : 'classes'
                        }`
                      : `Attend ${customNeed} consecutive ${
                          customNeed === 1 ? 'class' : 'classes'
                        }`}
                  </h3>
                </div>
              </div>
              {targetMet ? (
                <CheckCircle2 className="h-6 w-6 shrink-0 text-[#14B8A6]" />
              ) : (
                <TrendingUp className="h-6 w-6 shrink-0 text-[#DC5252]" />
              )}
            </div>
            <p className="mt-2 text-xs text-slate-600">
              {targetMet
                ? `Your current ${currentPct.toFixed(
                    2
                  )}% exceeds ${targetPct}%. You can miss ${customSkips} upcoming lectures without dropping below ${targetPct}%.`
                : `To raise your attendance from ${currentPct.toFixed(
                    2
                  )}% to ${targetPct}%, attend the next ${customNeed} lectures with zero absences.`}
            </p>
          </div>

          {/* 75% / 80% / 85% Quick Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[75, 80, 85].map((t) => {
              const need = neededForTarget(safeAttended, safeConducted, t);
              const skip = safeSkips(safeAttended, safeConducted, t);
              const met = currentPct >= t;

              return (
                <div
                  key={t}
                  className="rounded-2xl border border-indigo-100 bg-[#EFF6FF]/60 p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-[#4F46E5]">
                      {t}% Milestone
                    </span>
                    {met ? (
                      <CheckCircle2 className="h-4 w-4 text-[#14B8A6]" />
                    ) : (
                      <TrendingUp className="h-4 w-4 text-[#DC5252]" />
                    )}
                  </div>
                  {met ? (
                    <>
                      <p className="mt-2 font-mono text-xl font-bold text-[#0F766E] tabular-nums">
                        {skip} skips
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-600">Safe margin</p>
                    </>
                  ) : (
                    <>
                      <p className="mt-2 font-mono text-xl font-bold text-[#DC5252] tabular-nums">
                        +{need} classes
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-600">Needed consecutively</p>
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {/* Future Attendance Projection Simulator */}
          <div className="border-t border-indigo-100/70 pt-5">
            <h3 className="font-display text-sm font-bold text-[#312E81]">
              Future Attendance Projection Simulator
            </h3>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <div className="flex justify-between text-xs font-medium text-[#312E81]">
                  <span>Upcoming Classes to Attend</span>
                  <span className="font-mono font-bold text-[#0F766E] tabular-nums">
                    +{upcomingAttend}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={25}
                  value={upcomingAttend}
                  onChange={(e) => setUpcomingAttend(Number(e.target.value))}
                  className="mt-2 w-full accent-[#14B8A6]"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-medium text-[#312E81]">
                  <span>Upcoming Classes to Miss</span>
                  <span className="font-mono font-bold text-[#DC5252] tabular-nums">
                    +{upcomingMiss}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={15}
                  value={upcomingMiss}
                  onChange={(e) => setUpcomingMiss(Number(e.target.value))}
                  className="mt-2 w-full accent-[#DC5252]"
                />
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-indigo-100 bg-[#EFF6FF]/60 px-5 py-4">
              <div>
                <p className="text-xs font-medium text-slate-500">Projected Attendance</p>
                <p className="mt-1 font-mono text-2xl font-bold text-[#312E81] tabular-nums">
                  {projPct.toFixed(2)}%{' '}
                  <span className="text-xs font-normal text-slate-500">
                    ({projAttended} / {projConducted} classes)
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs font-semibold">
                {projPct >= currentPct ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-3 py-1 text-[#0F766E]">
                    <TrendingUp className="h-4 w-4" />+{(projPct - currentPct).toFixed(2)}%
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-3 py-1 text-[#DC5252]">
                    <TrendingDown className="h-4 w-4" />
                    {(projPct - currentPct).toFixed(2)}%
                  </span>
                )}
              </div>
            </div>

            <div className="mt-4 h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748B' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748B' }} />
                  <Tooltip formatter={(v) => `${v ?? 0}%`} />
                  <ReferenceLine
                    y={targetPct}
                    stroke="#8B5CF6"
                    strokeDasharray="4 4"
                    label={`${targetPct}%`}
                  />
                  <Bar dataKey="pct" name="Attendance %" fill="#4F46E5" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-xl bg-[#EFF6FF]/70 p-3 text-xs text-slate-600">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#4F46E5]" />
            <span>
              Approved leaves are recorded separately and do not add to attended class totals.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
