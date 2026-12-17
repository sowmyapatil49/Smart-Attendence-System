import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  CheckCircle2,
  Info,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AttendanceStatus, SubjectSummary } from '../../types/attendease';

interface RiskPredictorViewProps {
  subjects: SubjectSummary[];
  overallPercentage: number;
  overallAttended: number;
  overallConducted: number;
  onOpenCalculator: () => void;
}

function calcPct(attended: number, conducted: number): number {
  if (conducted <= 0) return 0;
  return (attended / conducted) * 100;
}

function classesNeededFor75(attended: number, conducted: number): number {
  if (conducted <= 0) return 0;
  if (calcPct(attended, conducted) >= 75) return 0;
  return Math.max(0, Math.ceil((0.75 * conducted - attended) / 0.25));
}

function safeSkipsAbove75(attended: number, conducted: number): number {
  if (conducted <= 0 || calcPct(attended, conducted) < 75) return 0;
  return Math.max(0, Math.floor(attended / 0.75 - conducted));
}

export const RiskPredictorView: React.FC<RiskPredictorViewProps> = ({
  subjects,
  overallPercentage,
  overallAttended,
  overallConducted,
  onOpenCalculator,
}) => {
  const [upcomingSessions, setUpcomingSessions] = useState<number>(6);
  const [plannedAbsences, setPlannedAbsences] = useState<number>(1);
  const [riskFilter, setRiskFilter] = useState<'all' | 'critical' | 'warning' | 'safe'>('all');

  const effectiveAbsences = Math.min(upcomingSessions, plannedAbsences);
  const effectiveAttends = Math.max(0, upcomingSessions - effectiveAbsences);

  const analyzedSubjects = useMemo(() => {
    return subjects.map((sub) => {
      const projectedConducted = sub.totalConducted + upcomingSessions;
      const projectedAttended = sub.attended + effectiveAttends;
      const projectedPct = calcPct(projectedAttended, projectedConducted);

      const currentTier: 'CRITICAL' | 'WARNING' | 'SAFE' | 'NO_CLASSES' =
        sub.totalConducted === 0
          ? 'NO_CLASSES'
          : sub.percentage < 75
          ? 'CRITICAL'
          : sub.percentage < 85
          ? 'WARNING'
          : 'SAFE';

      const projectedTier: 'CRITICAL' | 'WARNING' | 'SAFE' | 'NO_CLASSES' =
        projectedConducted === 0
          ? 'NO_CLASSES'
          : projectedPct < 75
          ? 'CRITICAL'
          : projectedPct < 85
          ? 'WARNING'
          : 'SAFE';

      const need75 = classesNeededFor75(sub.attended, sub.totalConducted);
      const skips75 = safeSkipsAbove75(sub.attended, sub.totalConducted);
      const projectedIfMiss2 = calcPct(sub.attended, sub.totalConducted + 2);

      let recommendation = '';
      if (sub.totalConducted === 0) {
        recommendation = 'No sessions conducted yet. Attend initial sessions consistently.';
      } else if (currentTier === 'CRITICAL') {
        recommendation = `Below 75% eligibility. Attend ${need75} consecutive ${
          need75 === 1 ? 'lecture' : 'lectures'
        } without absences to recover to 75%.`;
      } else if (currentTier === 'WARNING') {
        recommendation = `Approaching threshold. Margin is ${skips75} ${
          skips75 === 1 ? 'skip' : 'skips'
        }; missing 2 classes drops standing to ${projectedIfMiss2.toFixed(1)}%.`;
      } else {
        recommendation = `Healthy 85%+ buffer. Can miss up to ${skips75} classes while staying eligible above 75%.`;
      }

      return {
        ...sub,
        currentTier,
        projectedPct,
        projectedTier,
        need75,
        skips75,
        recommendation,
      };
    });
  }, [subjects, upcomingSessions, effectiveAttends]);

  const criticalCount = analyzedSubjects.filter((s) => s.currentTier === 'CRITICAL').length;
  const warningCount = analyzedSubjects.filter((s) => s.currentTier === 'WARNING').length;
  const safeCount = analyzedSubjects.filter((s) => s.currentTier === 'SAFE').length;

  const projectedOverallPct = calcPct(
    overallAttended + effectiveAttends * Math.max(1, subjects.length),
    overallConducted + upcomingSessions * Math.max(1, subjects.length)
  );

  const filtered = analyzedSubjects.filter((s) => {
    if (riskFilter === 'critical') return s.currentTier === 'CRITICAL';
    if (riskFilter === 'warning') return s.currentTier === 'WARNING';
    if (riskFilter === 'safe') return s.currentTier === 'SAFE';
    return true;
  });

  const chartData = analyzedSubjects.map((s) => ({
    code: s.code,
    current: Number(s.percentage.toFixed(1)),
    projected: Number(s.projectedPct.toFixed(1)),
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#312E81]">
            Smart Attendance Risk Predictor
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Transparent rule-based eligibility forecasting against the 75% institutional minimum
            and 85% safe zone.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenCalculator}
          className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#8B5CF6] px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:brightness-105 transition-all cursor-pointer self-start whitespace-nowrap shrink-0"
        >
          <Calculator className="h-4 w-4" />
          <span>Open Recovery Calculator</span>
        </button>
      </div>

      {/* Rule transparency note */}
      <div className="flex items-start gap-3 rounded-2xl border border-[#4F46E5]/20 bg-[#EFF6FF]/80 p-4 text-xs text-[#312E81]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#4F46E5]" />
        <p className="leading-relaxed">
          <strong>Rule-Based Calculation Notice:</strong> All risk bands and projections below are
          computed deterministically using your recorded attendance counts:{' '}
          <strong>Critical (&lt;75%)</strong>, <strong>Warning (75%–84.9%)</strong>, and{' '}
          <strong>Safe (85%+)</strong>. Approved leaves do not add attended credit.
        </p>
      </div>

      {/* 4 Risk Summary KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="attendease-card rounded-2xl bg-gradient-to-br from-white to-rose-50/70 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">Critical Risk (&lt;75%)</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-100 text-[#DC5252]">
              <ShieldAlert className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2.5 font-mono text-3xl font-bold text-[#DC5252] tabular-nums">
            {criticalCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">Immediate consecutive recovery needed</p>
        </div>

        <div className="attendease-card rounded-2xl bg-gradient-to-br from-white to-amber-50/70 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">Warning Zone (75–84%)</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <AlertTriangle className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2.5 font-mono text-3xl font-bold text-amber-700 tabular-nums">
            {warningCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">Approaching 75% boundary</p>
        </div>

        <div className="attendease-card rounded-2xl bg-gradient-to-br from-white to-teal-50/70 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">Safe Buffer (85%+)</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-100 text-[#0F766E]">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2.5 font-mono text-3xl font-bold text-[#0F766E] tabular-nums">
            {safeCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">Healthy eligibility margin</p>
        </div>

        <div className="attendease-card rounded-2xl bg-gradient-to-br from-[#312E81] to-[#4F46E5] p-5 text-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-indigo-200">Projected Semester %</span>
            <TrendingUp className="h-4 w-4 text-[#14B8A6]" />
          </div>
          <p className="mt-2.5 font-mono text-3xl font-bold tabular-nums">
            {projectedOverallPct.toFixed(1)}%
          </p>
          <p className="mt-1 text-xs text-indigo-200">
            Current: {overallPercentage.toFixed(1)}% (
            {projectedOverallPct >= overallPercentage ? '+' : ''}
            {(projectedOverallPct - overallPercentage).toFixed(1)}%)
          </p>
        </div>
      </div>

      {/* Interactive Scenario Controls + Chart */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="attendease-card rounded-2xl p-6 lg:col-span-5 space-y-5">
          <div>
            <h2 className="font-display text-base font-bold text-[#312E81]">
              Upcoming Class Risk Simulator
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Adjust upcoming classes and planned absences per subject to see how each course moves
              relative to 75%.
            </p>
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-[#312E81]">
              <span>Upcoming Classes (Per Subject)</span>
              <span className="font-mono text-[#4F46E5] tabular-nums">{upcomingSessions} classes</span>
            </div>
            <input
              type="range"
              min={1}
              max={20}
              value={upcomingSessions}
              onChange={(e) => {
                const next = Number(e.target.value);
                setUpcomingSessions(next);
                if (plannedAbsences > next) setPlannedAbsences(next);
              }}
              className="mt-2 w-full accent-[#4F46E5]"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-[#312E81]">
              <span>Expected Absences (Per Subject)</span>
              <span className="font-mono text-[#DC5252] tabular-nums">{effectiveAbsences} missed</span>
            </div>
            <input
              type="range"
              min={0}
              max={upcomingSessions}
              value={effectiveAbsences}
              onChange={(e) => setPlannedAbsences(Number(e.target.value))}
              className="mt-2 w-full accent-[#DC5252]"
            />
          </div>

          <div className="rounded-xl border border-indigo-100 bg-[#EFF6FF]/70 p-4 text-xs text-[#312E81]">
            <p className="font-semibold">
              Simulation Scenario: Attend {effectiveAttends} &amp; Miss {effectiveAbsences} of next{' '}
              {upcomingSessions} sessions
            </p>
            <p className="mt-1 text-slate-600">
              Any course projected below 75% is highlighted in red below so you can prioritize
              attendance early.
            </p>
          </div>
        </div>

        <div className="attendease-card rounded-2xl p-6 lg:col-span-7">
          <h2 className="font-display text-base font-bold text-[#312E81]">
            Current vs. Projected Subject Attendance (%)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Dashed line indicates the mandatory 75% eligibility threshold
          </p>
          <div className="mt-4 h-60 w-full">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} barGap={6}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E0E7FF" vertical={false} />
                  <XAxis dataKey="code" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#475569' }} />
                  <Tooltip formatter={(v) => `${v ?? 0}%`} />
                  <ReferenceLine y={75} stroke="#DC5252" strokeDasharray="4 4" label="75%" />
                  <Bar dataKey="current" name="Current %" fill="#8B5CF6" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="projected" name="Projected %" radius={[6, 6, 0, 0]}>
                    {chartData.map((entry, idx) => (
                      <Cell
                        key={`proj-${idx}`}
                        fill={
                          entry.projected >= 85
                            ? '#14B8A6'
                            : entry.projected >= 75
                            ? '#4F46E5'
                            : '#DC5252'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-slate-500">
                Enroll in courses to simulate risk projections.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Subject Risk Cards */}
      <div className="attendease-card rounded-2xl p-6">
        <div className="flex flex-col justify-between gap-3 border-b border-indigo-100 pb-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-base font-bold text-[#312E81]">
              Course-by-Course Eligibility Forecast
            </h2>
            <p className="text-xs text-slate-500">
              Filter courses by current standing tier to inspect exact action recommendations
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#EFF6FF] p-1 self-start">
            {(
              [
                ['all', 'All Courses'],
                ['critical', 'Critical (<75%)'],
                ['warning', 'Warning (75–84%)'],
                ['safe', 'Safe (85%+)'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setRiskFilter(k)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  riskFilter === k
                    ? 'bg-[#4F46E5] text-white shadow-xs'
                    : 'text-[#312E81]/80 hover:text-[#312E81]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            No courses fall under this risk category right now.
          </p>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {filtered.map((sub) => {
              const cardBorder =
                sub.currentTier === 'CRITICAL'
                  ? 'border-rose-200 bg-rose-50/45'
                  : sub.currentTier === 'WARNING'
                  ? 'border-amber-200 bg-amber-50/45'
                  : 'border-teal-200 bg-teal-50/35';
              const tierLabel =
                sub.currentTier === 'CRITICAL'
                  ? 'CRITICAL SHORTAGE'
                  : sub.currentTier === 'WARNING'
                  ? 'WARNING ZONE'
                  : sub.currentTier === 'SAFE'
                  ? 'SAFE BUFFER'
                  : 'NO CLASSES';
              const tierColor =
                sub.currentTier === 'CRITICAL'
                  ? 'text-[#DC5252]'
                  : sub.currentTier === 'WARNING'
                  ? 'text-amber-700'
                  : 'text-[#0F766E]';

              return (
                <div key={sub.subjectId} className={`rounded-2xl border p-5 ${cardBorder}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-slate-500">
                        <span className="font-mono font-bold text-[#4F46E5]">{sub.code}</span>
                        <span aria-hidden="true"> · </span>
                        <span className={`font-bold ${tierColor}`}>{tierLabel}</span>
                      </p>
                      <h3 className="mt-1 truncate font-display text-base font-bold text-[#312E81]">
                        {sub.name}
                      </h3>
                    </div>
                    <div className="text-right font-mono shrink-0 tabular-nums">
                      <p className={`text-xl font-bold ${tierColor}`}>
                        {sub.percentage.toFixed(1)}%
                      </p>
                      <p className="text-[11px] text-slate-500">
                        → {sub.projectedPct.toFixed(1)}% proj.
                      </p>
                    </div>
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-slate-700">
                    {sub.recommendation}
                  </p>

                  <div className="mt-3 flex items-center justify-between border-t border-slate-200/60 pt-3 text-xs">
                    <span className="font-mono text-slate-600 tabular-nums">
                      {sub.attended}/{sub.totalConducted} attended
                    </span>
                    <button
                      type="button"
                      onClick={onOpenCalculator}
                      className="inline-flex items-center gap-1 font-semibold text-[#4F46E5] hover:underline cursor-pointer"
                    >
                      <span>Simulate</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
