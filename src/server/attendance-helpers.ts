import { AttendanceStatus, SessionAttendanceStatus } from '../types/attendease.ts';

export { AttendanceStatus, type SessionAttendanceStatus };

export interface SubjectStatsInput {
  totalConducted: number;
  attended: number;
  absent: number;
  late: number;
  onLeave: number;
}

export interface ComputedSubjectMetrics extends SubjectStatsInput {
  percentage: number;
  statusBand: AttendanceStatus;
  classesNeededFor75: number;
  classesNeededFor80: number;
  classesNeededFor85: number;
  safeSkipsFor75: number;
  safeSkipsFor80: number;
  safeSkipsFor85: number;
}

/**
 * Computes attendance percentage using the official college rule:
 * Attendance Percentage = (Classes Attended / Total Classes Conducted) * 100
 *
 * IMPORTANT: Approved leave (ON_LEAVE) does NOT automatically count as attended.
 * PRESENT and LATE count toward Classes Attended.
 * All four statuses (PRESENT, LATE, ABSENT, ON_LEAVE) count toward conducted sessions.
 */
export function computeAttendancePercentage(attended: number, conducted: number): number {
  if (conducted <= 0) return 0;
  return Number(((attended / conducted) * 100).toFixed(2));
}

export function classesNeededForTarget(
  attended: number,
  conducted: number,
  targetPct: number
): number {
  if (conducted === 0) return targetPct > 0 ? 1 : 0;
  const current = (attended / conducted) * 100;
  if (current >= targetPct) return 0;
  const targetRatio = targetPct / 100;
  if (targetRatio >= 1) return Infinity;
  // (attended + x) / (conducted + x) >= targetRatio
  // x * (1 - targetRatio) >= targetRatio * conducted - attended
  const needed = Math.ceil((targetRatio * conducted - attended) / (1 - targetRatio));
  return Math.max(0, needed);
}

export function safeSkipsAllowed(
  attended: number,
  conducted: number,
  minRequiredPct: number
): number {
  if (conducted === 0) return 0;
  const minRatio = minRequiredPct / 100;
  if (minRatio <= 0) return 0;
  const current = (attended / conducted) * 100;
  if (current < minRequiredPct) return 0;
  // attended / (conducted + y) >= minRatio => y <= attended / minRatio - conducted
  const skips = Math.floor(attended / minRatio - conducted);
  return Math.max(0, skips);
}

export function getAttendanceStatus(percentage: number): AttendanceStatus {
  if (percentage >= 85) return AttendanceStatus.SAFE;
  if (percentage >= 75) return AttendanceStatus.WARNING;
  return AttendanceStatus.SHORTAGE;
}

export function computeMetricsFromCounts(counts: SubjectStatsInput): ComputedSubjectMetrics {
  const percentage = computeAttendancePercentage(counts.attended, counts.totalConducted);
  const statusBand = getAttendanceStatus(percentage);

  return {
    ...counts,
    percentage,
    statusBand,
    classesNeededFor75: classesNeededForTarget(counts.attended, counts.totalConducted, 75),
    classesNeededFor80: classesNeededForTarget(counts.attended, counts.totalConducted, 80),
    classesNeededFor85: classesNeededForTarget(counts.attended, counts.totalConducted, 85),
    safeSkipsFor75: safeSkipsAllowed(counts.attended, counts.totalConducted, 75),
    safeSkipsFor80: safeSkipsAllowed(counts.attended, counts.totalConducted, 80),
    safeSkipsFor85: safeSkipsAllowed(counts.attended, counts.totalConducted, 85),
  };
}

export function tallyAttendanceRecords(records: Array<{ status: string }>): SubjectStatsInput {
  let totalConducted = 0;
  let attended = 0;
  let absent = 0;
  let late = 0;
  let onLeave = 0;

  for (const r of records) {
    totalConducted += 1;
    if (r.status === 'PRESENT') {
      attended += 1;
    } else if (r.status === 'LATE') {
      attended += 1;
      late += 1;
    } else if (r.status === 'ABSENT') {
      absent += 1;
    } else if (r.status === 'ON_LEAVE') {
      onLeave += 1;
    }
  }

  return { totalConducted, attended, absent, late, onLeave };
}
