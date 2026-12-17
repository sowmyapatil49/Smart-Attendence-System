export type UserRole = 'STUDENT' | 'FACULTY' | 'ADMIN';

export enum AttendanceStatus {
  SAFE = 'SAFE',
  WARNING = 'WARNING',
  SHORTAGE = 'SHORTAGE',
}

export type SessionAttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'ON_LEAVE';

export interface StudentProfile {
  id: number;
  userId: number;
  usn: string;
  department: string;
  semester: number;
  section: string;
  targetPercentage: number;
  academicYear: string;
}

export interface FacultyProfile {
  id: number;
  userId: number;
  employeeCode: string;
  department: string;
  designation: string;
}

export interface AdminProfile {
  id: number;
  userId: number;
  adminCode: string;
  officeTitle: string;
}

export interface AuthUser {
  id: number;
  uid: string | null;
  email: string;
  role: UserRole;
  fullName: string;
  avatarUrl: string | null;
  isActive: boolean;
  studentProfile?: StudentProfile | null;
  facultyProfile?: FacultyProfile | null;
  adminProfile?: AdminProfile | null;
}

export interface SubjectSummary {
  subjectId: number;
  code: string;
  name: string;
  semester?: number;
  credits: number;
  minRequiredPct: number;
  facultyName: string;
  facultyDesignation: string;
  totalConducted: number;
  attended: number;
  absent: number;
  late: number;
  onLeave: number;
  percentage: number;
  statusBand: AttendanceStatus;
  classesNeededFor75: number;
  classesNeededFor80: number;
  classesNeededFor85: number;
  safeSkipsFor75: number;
  safeSkipsFor80: number;
  safeSkipsFor85: number;
}

export interface AttendanceLogItem {
  id: number;
  date: string;
  sessionSlot: string;
  status: SessionAttendanceStatus;
  remarks: string | null;
  subjectId?: number;
  subjectCode: string;
  subjectName: string;
}

export interface NotificationItem {
  id: number;
  userId: number;
  category:
    | 'LOW_ATTENDANCE'
    | 'SUBJECT_WARNING'
    | 'LEAVE_UPDATE'
    | 'ATTENDANCE_MARKED'
    | 'FACULTY_ANNOUNCEMENT'
    | 'ACADEMIC_REMINDER';
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface TimetableItem {
  id: number;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  room: string;
  subjectCode: string;
  subjectName: string;
}

export interface LeaveItem {
  id: number;
  studentId: number;
  subjectId: number | null;
  subjectCode: string | null;
  subjectName: string | null;
  startDate: string;
  endDate: string;
  leaveType: string;
  reason: string;
  documentName: string | null;
  hasDocument?: boolean;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
  studentName?: string;
  usn?: string;
  department?: string;
  semester?: number;
}

export interface WeeklySummaryItem {
  weekLabel: string;
  weekStart: string;
  conducted: number;
  attended: number;
  missed: number;
  onLeave: number;
  percentage: number;
}

export interface RiskPredictorItem {
  subjectId: number;
  code: string;
  name: string;
  percentage: number;
  riskLevel: 'HIGH_RISK' | 'AT_RISK' | 'WATCH';
  classesNeededFor75: number;
  classesNeededFor80: number;
  classesNeededForGoal: number | null;
  safeSkipsFor75: number;
  projectedIfMiss2: number;
  projectedIfAttend5: number;
}

export interface StudentDashboardData {
  student: StudentProfile;
  user: AuthUser;
  overall: {
    totalConducted: number;
    attended: number;
    absent: number;
    late: number;
    onLeave: number;
    percentage: number;
    statusBand: AttendanceStatus;
    classesNeededFor75: number;
    classesNeededFor80: number;
    classesNeededFor85: number;
    safeSkipsFor75: number;
    safeSkipsFor80: number;
    safeSkipsFor85: number;
  };
  goalNeededClasses: number | null;
  goalSafeSkips: number;
  subjects: SubjectSummary[];
  recentActivity: AttendanceLogItem[];
  timetable: TimetableItem[];
  notifications: NotificationItem[];
  weeklySummary: WeeklySummaryItem[];
  atRiskSubjects: RiskPredictorItem[];
  pendingLeavesCount: number;
}

export interface SearchedStudentSubject {
  subjectId: number;
  code: string;
  name: string;
  semester: number;
  facultyName: string;
  totalConducted: number;
  attended: number;
  absent: number;
  late: number;
  onLeave: number;
  percentage: number;
  statusBand: AttendanceStatus;
  classesNeededFor75: number;
  safeSkipsFor75: number;
}

export interface SearchedStudentRecord {
  studentId: number;
  userId: number;
  fullName: string;
  email: string;
  usn: string;
  branch: string;
  department: string;
  semester: number;
  section: string;
  isActive: boolean;
  overall: {
    totalConducted: number;
    attended: number;
    absent: number;
    late: number;
    onLeave: number;
    percentage: number;
    statusBand: AttendanceStatus;
    classesNeededFor75: number;
    safeSkipsFor75: number;
  };
  subjects: SearchedStudentSubject[];
}
