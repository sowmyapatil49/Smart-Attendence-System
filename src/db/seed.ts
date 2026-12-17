import { count, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  admins,
  attendanceRecords,
  enrollments,
  faculty,
  leaveApplications,
  notifications,
  students,
  subjects,
  timetables,
  users,
} from './schema.ts';

let seedPromise: Promise<void> | null = null;

export async function ensureDatabaseSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

function getRecentSchoolDates(): string[] {
  // Generate 24 recent weekday dates leading up to 2026-12-04
  const dates: string[] = [];
  const cursor = new Date('2026-12-04T12:00:00Z');
  while (dates.length < 24) {
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) {
      dates.push(cursor.toISOString().slice(0, 10));
    }
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return dates.reverse(); // oldest -> newest
}

async function runSeed(): Promise<void> {
  const existingUsers = await db.select({ value: count() }).from(users);
  if ((existingUsers[0]?.value ?? 0) > 0) {
    await backfillStudentsWithZeroAttendance();
    return;
  }

  // 1. Seed Admin (linked to workspace owner email for instant Google Sign-In, or first-run claim)
  const [adminUser] = await db
    .insert(users)
    .values({
      email: 'smithakrsmitha02@gmail.com',
      role: 'ADMIN',
      fullName: 'Dr. Smitha K. R.',
      avatarUrl: '/src/assets/images/avatar_faculty_portrait_1796393023862.jpg',
    })
    .returning();

  await db.insert(admins).values({
    userId: adminUser.id,
    adminCode: 'ADM-2026-01',
    officeTitle: 'Dean of Academic Records & Compliance',
  });

  // 2. Seed Faculty
  const facultyInputs = [
    {
      email: 'meera.nair@attendease.edu',
      fullName: 'Dr. Meera Nair',
      employeeCode: 'FAC-CSE-101',
      department: 'Computer Science & Engineering',
      designation: 'Associate Professor',
      avatarUrl: '/src/assets/images/avatar_faculty_portrait_1796393023862.jpg',
    },
    {
      email: 'rajesh.kapoor@attendease.edu',
      fullName: 'Prof. Rajesh Kapoor',
      employeeCode: 'FAC-CSE-104',
      department: 'Computer Science & Engineering',
      designation: 'Assistant Professor',
      avatarUrl: null,
    },
    {
      email: 'ananya.deshmukh@attendease.edu',
      fullName: 'Dr. Ananya Deshmukh',
      employeeCode: 'FAC-ECE-201',
      department: 'Electronics & Communication',
      designation: 'Professor & HOD',
      avatarUrl: null,
    },
  ];

  const createdFaculty: Array<{ id: number; userId: number; department: string; fullName: string }> = [];
  for (const f of facultyInputs) {
    const [u] = await db
      .insert(users)
      .values({
        email: f.email,
        role: 'FACULTY',
        fullName: f.fullName,
        avatarUrl: f.avatarUrl,
      })
      .returning();
    const [fac] = await db
      .insert(faculty)
      .values({
        userId: u.id,
        employeeCode: f.employeeCode,
        department: f.department,
        designation: f.designation,
      })
      .returning();
    createdFaculty.push({ id: fac.id, userId: u.id, department: f.department, fullName: f.fullName });
  }

  // 3. Seed Subjects
  const subjectInputs = [
    {
      code: 'CS501',
      name: 'Database Management Systems',
      department: 'Computer Science & Engineering',
      semester: 5,
      credits: 4,
      facultyId: createdFaculty[0].id,
      minRequiredPct: 75,
    },
    {
      code: 'CS502',
      name: 'Operating Systems',
      department: 'Computer Science & Engineering',
      semester: 5,
      credits: 4,
      facultyId: createdFaculty[0].id,
      minRequiredPct: 75,
    },
    {
      code: 'CS503',
      name: 'Computer Networks',
      department: 'Computer Science & Engineering',
      semester: 5,
      credits: 4,
      facultyId: createdFaculty[1].id,
      minRequiredPct: 75,
    },
    {
      code: 'CS504',
      name: 'Software Engineering & Agile Design',
      department: 'Computer Science & Engineering',
      semester: 5,
      credits: 3,
      facultyId: createdFaculty[1].id,
      minRequiredPct: 75,
    },
    {
      code: 'CS505',
      name: 'Machine Learning Foundations',
      department: 'Computer Science & Engineering',
      semester: 5,
      credits: 4,
      facultyId: createdFaculty[0].id,
      minRequiredPct: 75,
    },
    {
      code: 'EC301',
      name: 'Digital Signal Processing',
      department: 'Electronics & Communication',
      semester: 3,
      credits: 4,
      facultyId: createdFaculty[2].id,
      minRequiredPct: 75,
    },
    {
      code: 'EC302',
      name: 'Analog & Mixed-Signal Circuits',
      department: 'Electronics & Communication',
      semester: 3,
      credits: 4,
      facultyId: createdFaculty[2].id,
      minRequiredPct: 75,
    },
    {
      code: 'EC303',
      name: 'Signals & Linear Systems',
      department: 'Electronics & Communication',
      semester: 3,
      credits: 3,
      facultyId: createdFaculty[2].id,
      minRequiredPct: 75,
    },
  ];

  const createdSubjects = await db.insert(subjects).values(subjectInputs).returning();

  // 4. Seed Students
  const studentInputs = [
    {
      email: 'aarav.sharma@attendease.edu',
      fullName: 'Aarav Sharma',
      usn: '1MS23CS014',
      department: 'Computer Science & Engineering',
      semester: 5,
      section: 'A',
      targetPercentage: 85,
      avatarUrl: '/src/assets/images/avatar_student_portrait_1796393023349.jpg',
    },
    {
      email: 'diya.kulkarni@attendease.edu',
      fullName: 'Diya Kulkarni',
      usn: '1MS23CS018',
      department: 'Computer Science & Engineering',
      semester: 5,
      section: 'A',
      targetPercentage: 90,
      avatarUrl: null,
    },
    {
      email: 'rohan.verma@attendease.edu',
      fullName: 'Rohan Verma',
      usn: '1MS23CS022',
      department: 'Computer Science & Engineering',
      semester: 5,
      section: 'A',
      targetPercentage: 80,
      avatarUrl: null,
    },
    {
      email: 'sneha.iyer@attendease.edu',
      fullName: 'Sneha Iyer',
      usn: '1MS23CS027',
      department: 'Computer Science & Engineering',
      semester: 5,
      section: 'A',
      targetPercentage: 85,
      avatarUrl: null,
    },
    {
      email: 'kabir.mehta@attendease.edu',
      fullName: 'Kabir Mehta',
      usn: '1MS23CS031',
      department: 'Computer Science & Engineering',
      semester: 5,
      section: 'A',
      targetPercentage: 75,
      avatarUrl: null,
    },
    {
      email: 'ishita.rao@attendease.edu',
      fullName: 'Ishita Rao',
      usn: '1MS23CS035',
      department: 'Computer Science & Engineering',
      semester: 5,
      section: 'B',
      targetPercentage: 85,
      avatarUrl: null,
    },
    {
      email: 'vikram.hegde@attendease.edu',
      fullName: 'Vikram Hegde',
      usn: '1MS24EC008',
      department: 'Electronics & Communication',
      semester: 3,
      section: 'A',
      targetPercentage: 80,
      avatarUrl: null,
    },
    {
      email: 'nisha.patel@attendease.edu',
      fullName: 'Nisha Patel',
      usn: '1MS24EC012',
      department: 'Electronics & Communication',
      semester: 3,
      section: 'A',
      targetPercentage: 85,
      avatarUrl: null,
    },
  ];

  const createdStudents: Array<{
    id: number;
    userId: number;
    usn: string;
    department: string;
    semester: number;
    section: string;
    fullName: string;
  }> = [];

  for (const s of studentInputs) {
    const [u] = await db
      .insert(users)
      .values({
        email: s.email,
        role: 'STUDENT',
        fullName: s.fullName,
        avatarUrl: s.avatarUrl,
      })
      .returning();
    const [st] = await db
      .insert(students)
      .values({
        userId: u.id,
        usn: s.usn,
        department: s.department,
        semester: s.semester,
        section: s.section,
        targetPercentage: s.targetPercentage,
      })
      .returning();
    createdStudents.push({
      id: st.id,
      userId: u.id,
      usn: st.usn,
      department: st.department,
      semester: st.semester,
      section: st.section,
      fullName: s.fullName,
    });
  }

  // 5. Enroll students into matching subjects
  const enrollmentRows: Array<{ studentId: number; subjectId: number }> = [];
  for (const st of createdStudents) {
    for (const sub of createdSubjects) {
      if (sub.department === st.department && sub.semester === st.semester) {
        enrollmentRows.push({ studentId: st.id, subjectId: sub.id });
      }
    }
  }
  await db.insert(enrollments).values(enrollmentRows);

  // 6. Seed Timetables
  const cseSubs = createdSubjects.filter((s) => s.department === 'Computer Science & Engineering');
  const eceSubs = createdSubjects.filter((s) => s.department === 'Electronics & Communication');

  const timetableRows = [
    {
      subjectId: cseSubs[0].id,
      department: 'Computer Science & Engineering',
      semester: 5,
      section: 'A',
      dayOfWeek: 'MONDAY',
      startTime: '09:00 AM',
      endTime: '10:00 AM',
      room: 'LH-304',
    },
    {
      subjectId: cseSubs[1].id,
      department: 'Computer Science & Engineering',
      semester: 5,
      section: 'A',
      dayOfWeek: 'MONDAY',
      startTime: '10:15 AM',
      endTime: '11:15 AM',
      room: 'LH-304',
    },
    {
      subjectId: cseSubs[2].id,
      department: 'Computer Science & Engineering',
      semester: 5,
      section: 'A',
      dayOfWeek: 'TUESDAY',
      startTime: '09:00 AM',
      endTime: '10:00 AM',
      room: 'CS-Lab 2',
    },
    {
      subjectId: cseSubs[3].id,
      department: 'Computer Science & Engineering',
      semester: 5,
      section: 'A',
      dayOfWeek: 'TUESDAY',
      startTime: '11:30 AM',
      endTime: '12:30 PM',
      room: 'LH-202',
    },
    {
      subjectId: cseSubs[4].id,
      department: 'Computer Science & Engineering',
      semester: 5,
      section: 'A',
      dayOfWeek: 'WEDNESDAY',
      startTime: '09:00 AM',
      endTime: '10:00 AM',
      room: 'AI-Studio 1',
    },
    {
      subjectId: cseSubs[0].id,
      department: 'Computer Science & Engineering',
      semester: 5,
      section: 'A',
      dayOfWeek: 'THURSDAY',
      startTime: '10:15 AM',
      endTime: '11:15 AM',
      room: 'LH-304',
    },
    {
      subjectId: cseSubs[2].id,
      department: 'Computer Science & Engineering',
      semester: 5,
      section: 'A',
      dayOfWeek: 'FRIDAY',
      startTime: '09:00 AM',
      endTime: '10:00 AM',
      room: 'LH-304',
    },
    {
      subjectId: cseSubs[1].id,
      department: 'Computer Science & Engineering',
      semester: 5,
      section: 'A',
      dayOfWeek: 'FRIDAY',
      startTime: '10:15 AM',
      endTime: '11:15 AM',
      room: 'LH-304',
    },
    {
      subjectId: cseSubs[4].id,
      department: 'Computer Science & Engineering',
      semester: 5,
      section: 'A',
      dayOfWeek: 'FRIDAY',
      startTime: '11:30 AM',
      endTime: '12:30 PM',
      room: 'AI-Studio 1',
    },
    {
      subjectId: eceSubs[0].id,
      department: 'Electronics & Communication',
      semester: 3,
      section: 'A',
      dayOfWeek: 'FRIDAY',
      startTime: '09:00 AM',
      endTime: '10:00 AM',
      room: 'EC-201',
    },
    {
      subjectId: eceSubs[1].id,
      department: 'Electronics & Communication',
      semester: 3,
      section: 'A',
      dayOfWeek: 'FRIDAY',
      startTime: '10:15 AM',
      endTime: '11:15 AM',
      room: 'EC-Lab 1',
    },
  ];
  await db.insert(timetables).values(timetableRows);

  // 7. Seed Realistic Attendance Records across 24 weekdays
  const schoolDates = getRecentSchoolDates();
  const attendanceRows: Array<{
    studentId: number;
    subjectId: number;
    date: string;
    sessionSlot: string;
    status: string;
    markedByFacultyId: number | null;
    remarks: string | null;
  }> = [];

  // Pattern generators per subject for Aarav Sharma (index 0) so all status bands & features are rich
  const aaravPatterns: Record<string, string[]> = {
    // 20/22 = 90.9% (Green)
    CS501: [
      'PRESENT', 'PRESENT', 'PRESENT', 'PRESENT', 'LATE', 'PRESENT', 'PRESENT', 'ABSENT',
      'PRESENT', 'PRESENT', 'PRESENT', 'PRESENT', 'PRESENT', 'PRESENT', 'PRESENT', 'ON_LEAVE',
      'PRESENT', 'PRESENT', 'PRESENT', 'PRESENT', 'PRESENT', 'PRESENT',
    ],
    // 16/20 = 80.0% (Yellow)
    CS502: [
      'PRESENT', 'ABSENT', 'PRESENT', 'PRESENT', 'LATE', 'PRESENT', 'ABSENT', 'PRESENT',
      'PRESENT', 'PRESENT', 'ON_LEAVE', 'PRESENT', 'PRESENT', 'ABSENT', 'PRESENT', 'PRESENT',
      'LATE', 'PRESENT', 'PRESENT', 'PRESENT',
    ],
    // 13/21 = 61.90% (Red - Critical; includes 1 ON_LEAVE)
    CS503: [
      'PRESENT', 'ABSENT', 'ABSENT', 'PRESENT', 'PRESENT', 'ABSENT', 'PRESENT', 'ON_LEAVE',
      'ABSENT', 'PRESENT', 'PRESENT', 'ABSENT', 'PRESENT', 'LATE', 'PRESENT', 'ABSENT',
      'PRESENT', 'PRESENT', 'ABSENT', 'PRESENT', 'PRESENT',
    ],
    // 17/19 = 89.5% (Green)
    CS504: [
      'PRESENT', 'PRESENT', 'PRESENT', 'LATE', 'PRESENT', 'PRESENT', 'ABSENT', 'PRESENT',
      'PRESENT', 'PRESENT', 'PRESENT', 'PRESENT', 'ABSENT', 'PRESENT', 'PRESENT', 'PRESENT',
      'PRESENT', 'PRESENT', 'PRESENT',
    ],
    // 14/19 = 73.7% (Red - Just below 75%)
    CS505: [
      'PRESENT', 'ABSENT', 'PRESENT', 'PRESENT', 'ABSENT', 'PRESENT', 'LATE', 'PRESENT',
      'ABSENT', 'PRESENT', 'PRESENT', 'ON_LEAVE', 'PRESENT', 'ABSENT', 'PRESENT', 'PRESENT',
      'PRESENT', 'PRESENT', 'PRESENT',
    ],
  };

  for (const st of createdStudents) {
    const matchingSubjects = createdSubjects.filter(
      (sub) => sub.department === st.department && sub.semester === st.semester
    );

    matchingSubjects.forEach((sub, subIdx) => {
      const slot =
        subIdx === 0
          ? '09:00 AM'
          : subIdx === 1
          ? '10:15 AM'
          : subIdx === 2
          ? '11:30 AM'
          : subIdx === 3
          ? '02:00 PM'
          : '03:15 PM';

      if (st.usn === '1MS23CS014' && aaravPatterns[sub.code]) {
        const pattern = aaravPatterns[sub.code];
        pattern.forEach((status, idx) => {
          const d = schoolDates[idx];
          if (!d) return;
          attendanceRows.push({
            studentId: st.id,
            subjectId: sub.id,
            date: d,
            sessionSlot: slot,
            status,
            markedByFacultyId: sub.facultyId,
            remarks:
              status === 'ON_LEAVE'
                ? 'Approved leave recorded (not counted as attended)'
                : status === 'LATE'
                ? 'Arrived 10 mins after lecture start'
                : null,
          });
        });
      } else {
        // Other students: realistic varied attendance
        const seedOffset = st.id * 7 + subIdx * 3;
        schoolDates.slice(0, 18).forEach((d, idx) => {
          const mod = (idx + seedOffset) % 11;
          const status =
            mod === 0 ? 'ABSENT' : mod === 4 && st.id % 2 === 1 ? 'ABSENT' : mod === 7 ? 'LATE' : 'PRESENT';
          attendanceRows.push({
            studentId: st.id,
            subjectId: sub.id,
            date: d,
            sessionSlot: slot,
            status,
            markedByFacultyId: sub.facultyId,
            remarks: null,
          });
        });
      }
    });
  }

  await db.insert(attendanceRecords).values(attendanceRows);

  // 8. Seed Leave Applications
  const aarav = createdStudents[0];
  const diya = createdStudents[1];
  const rohan = createdStudents[2];
  await db.insert(leaveApplications).values([
    {
      studentId: aarav.id,
      subjectId: cseSubs[2].id,
      startDate: schoolDates[7],
      endDate: schoolDates[7],
      leaveType: 'MEDICAL',
      reason: 'Acute viral fever with clinical rest advised by campus health center.',
      documentName: 'campus_clinic_note_nov.pdf',
      status: 'APPROVED',
      reviewedByUserId: createdFaculty[1].userId,
      reviewNote: 'Approved per medical note. Note: Approved leave does not add attendance credit.',
      reviewedAt: new Date('2026-11-16T10:30:00Z'),
    },
    {
      studentId: aarav.id,
      subjectId: cseSubs[0].id,
      startDate: '2026-12-08',
      endDate: '2026-12-09',
      leaveType: 'ACADEMIC',
      reason: 'Representing department at National Inter-University Hackathon Finals.',
      documentName: 'hackathon_invitation_letter.pdf',
      status: 'PENDING',
    },
    {
      studentId: aarav.id,
      subjectId: null,
      startDate: '2026-11-04',
      endDate: '2026-11-04',
      leaveType: 'PERSONAL',
      reason: 'Family travel request submitted retroactively without supporting letter.',
      status: 'REJECTED',
      reviewedByUserId: createdFaculty[0].userId,
      reviewNote: 'Personal leave requests require 48-hour advance submission.',
      reviewedAt: new Date('2026-11-05T14:00:00Z'),
    },
    {
      studentId: diya.id,
      subjectId: cseSubs[0].id,
      startDate: '2026-12-07',
      endDate: '2026-12-08',
      leaveType: 'MEDICAL',
      reason: 'Dental surgery follow-up appointment.',
      documentName: 'dental_appointment_slip.pdf',
      status: 'PENDING',
    },
    {
      studentId: rohan.id,
      subjectId: cseSubs[1].id,
      startDate: '2026-12-10',
      endDate: '2026-12-10',
      leaveType: 'ACADEMIC',
      reason: 'IEEE Robotics symposium paper presentation.',
      status: 'PENDING',
    },
  ]);

  // 9. Seed Notifications
  await db.insert(notifications).values([
    {
      userId: aarav.userId,
      category: 'LOW_ATTENDANCE',
      title: 'Attendance Below 75% in Computer Networks (CS503)',
      message:
        'Your current attendance in CS503 is 61.90%. Attend the next 11 consecutive lectures to restore 75% eligibility.',
      isRead: false,
    },
    {
      userId: aarav.userId,
      category: 'SUBJECT_WARNING',
      title: 'Action Needed: Machine Learning Foundations (CS505)',
      message:
        'Your CS505 attendance stands at 73.68%. Attending the next 1 class brings you back above the 75% threshold.',
      isRead: false,
    },
    {
      userId: aarav.userId,
      category: 'LEAVE_UPDATE',
      title: 'Medical Leave Approved (Nov 13)',
      message:
        'Prof. Rajesh Kapoor approved your medical leave request. Per college policy, approved leave does not count as attended.',
      isRead: true,
    },
    {
      userId: aarav.userId,
      category: 'FACULTY_ANNOUNCEMENT',
      title: 'DBMS Lab Evaluation Rescheduled',
      message:
        'Dr. Meera Nair posted: Next week CS501 lab evaluation moves to LH-304 at 09:00 AM sharp.',
      isRead: false,
    },
    {
      userId: aarav.userId,
      category: 'ACADEMIC_REMINDER',
      title: 'End-Semester Eligibility Audit on Dec 18',
      message:
        'Office of Academic Records reminds all Semester 5 students to maintain at least 75% attendance before hall ticket generation.',
      isRead: false,
    },
    {
      userId: createdFaculty[0].userId,
      category: 'LEAVE_UPDATE',
      title: '2 Pending Leave Requests Need Review',
      message:
        'Students from CSE Semester 5 have submitted new leave applications awaiting faculty review.',
      isRead: false,
    },
  ]);
}

const DEMO_SUBJECT_PATTERNS: Array<Array<'PRESENT' | 'ABSENT' | 'LATE' | 'ON_LEAVE'>> = [
  // Subject 1: 20/22 = 90.91% (SAFE)
  [
    'PRESENT', 'PRESENT', 'PRESENT', 'LATE', 'PRESENT', 'PRESENT', 'ABSENT', 'PRESENT',
    'PRESENT', 'PRESENT', 'PRESENT', 'PRESENT', 'PRESENT', 'PRESENT', 'ABSENT', 'PRESENT',
    'PRESENT', 'PRESENT', 'PRESENT', 'PRESENT', 'PRESENT', 'PRESENT',
  ],
  // Subject 2: 16/20 = 80.00% (WARNING)
  [
    'PRESENT', 'ABSENT', 'PRESENT', 'PRESENT', 'LATE', 'PRESENT', 'ABSENT', 'PRESENT',
    'PRESENT', 'PRESENT', 'ON_LEAVE', 'PRESENT', 'PRESENT', 'ABSENT', 'PRESENT', 'PRESENT',
    'LATE', 'PRESENT', 'PRESENT', 'PRESENT',
  ],
  // Subject 3: 13/21 = 61.90% (SHORTAGE; includes 1 ON_LEAVE)
  [
    'PRESENT', 'ABSENT', 'ABSENT', 'PRESENT', 'PRESENT', 'ABSENT', 'PRESENT', 'ON_LEAVE',
    'ABSENT', 'PRESENT', 'PRESENT', 'ABSENT', 'PRESENT', 'LATE', 'PRESENT', 'ABSENT',
    'PRESENT', 'PRESENT', 'ABSENT', 'PRESENT', 'PRESENT',
  ],
  // Subject 4: 17/19 = 89.47% (SAFE)
  [
    'PRESENT', 'PRESENT', 'PRESENT', 'LATE', 'PRESENT', 'PRESENT', 'ABSENT', 'PRESENT',
    'PRESENT', 'PRESENT', 'PRESENT', 'PRESENT', 'ABSENT', 'PRESENT', 'PRESENT', 'PRESENT',
    'PRESENT', 'PRESENT', 'PRESENT',
  ],
  // Subject 5: 14/19 = 73.68% (SHORTAGE - Just below 75%)
  [
    'PRESENT', 'ABSENT', 'PRESENT', 'PRESENT', 'ABSENT', 'PRESENT', 'LATE', 'PRESENT',
    'ABSENT', 'PRESENT', 'PRESENT', 'ON_LEAVE', 'PRESENT', 'ABSENT', 'PRESENT', 'PRESENT',
    'PRESENT', 'PRESENT', 'PRESENT',
  ],
];

const DEMO_SLOTS = ['09:00 AM', '10:15 AM', '11:30 AM', '02:00 PM', '03:15 PM'];

async function selectAtLeastFiveSubjects(department: string, semester: number) {
  const allSubjects = await db.select().from(subjects).orderBy(subjects.id);
  const picked: typeof allSubjects = [];
  const seenIds = new Set<number>();

  const pushUnique = (items: typeof allSubjects) => {
    for (const item of items) {
      if (!seenIds.has(item.id)) {
        seenIds.add(item.id);
        picked.push(item);
      }
    }
  };

  // 1. Exact department + semester
  pushUnique(allSubjects.filter((s) => s.department === department && s.semester === semester));
  // 2. Same department fallback if < 5
  if (picked.length < 5) {
    pushUnique(allSubjects.filter((s) => s.department === department));
  }
  // 3. Remaining subjects so every student tracks at least 5 subjects
  if (picked.length < 5) {
    pushUnique(allSubjects);
  }

  return picked.slice(0, Math.max(5, picked.filter((s) => s.department === department && s.semester === semester).length));
}

async function seedSampleAttendanceForStudent(
  studentId: number,
  userId: number,
  enrolledSubs: Array<{ id: number; code: string; name: string; facultyId: number | null }>
): Promise<void> {
  const existingAtt = await db
    .select({ value: count() })
    .from(attendanceRecords)
    .where(eq(attendanceRecords.studentId, studentId));

  if ((existingAtt[0]?.value ?? 0) > 0 || enrolledSubs.length === 0) {
    return;
  }

  const schoolDates = getRecentSchoolDates();
  const rowsToInsert: Array<{
    studentId: number;
    subjectId: number;
    date: string;
    sessionSlot: string;
    status: string;
    markedByFacultyId: number | null;
    remarks: string | null;
  }> = [];

  enrolledSubs.forEach((sub, subIdx) => {
    const pattern = DEMO_SUBJECT_PATTERNS[subIdx % DEMO_SUBJECT_PATTERNS.length];
    const slot = DEMO_SLOTS[subIdx % DEMO_SLOTS.length];
    pattern.forEach((status, dayIdx) => {
      const dateStr = schoolDates[dayIdx];
      if (!dateStr) return;
      rowsToInsert.push({
        studentId,
        subjectId: sub.id,
        date: dateStr,
        sessionSlot: slot,
        status,
        markedByFacultyId: sub.facultyId,
        remarks:
          status === 'ON_LEAVE'
            ? 'Approved leave recorded (not counted as attended)'
            : status === 'LATE'
            ? 'Arrived 10 mins after lecture start'
            : null,
      });
    });
  });

  if (rowsToInsert.length > 0) {
    await db.insert(attendanceRecords).values(rowsToInsert).onConflictDoNothing();
  }

  const notifAlerts: Array<{
    userId: number;
    category: string;
    title: string;
    message: string;
    isRead: boolean;
  }> = [];

  if (enrolledSubs[2]) {
    notifAlerts.push({
      userId,
      category: 'LOW_ATTENDANCE',
      title: `Attendance Below 75% in ${enrolledSubs[2].name} (${enrolledSubs[2].code})`,
      message: `Your current attendance in ${enrolledSubs[2].code} is 61.90%. Attend the next 11 consecutive lectures to restore 75% eligibility.`,
      isRead: false,
    });
  }
  if (enrolledSubs[4]) {
    notifAlerts.push({
      userId,
      category: 'SUBJECT_WARNING',
      title: `Action Needed: ${enrolledSubs[4].name} (${enrolledSubs[4].code})`,
      message: `Your ${enrolledSubs[4].code} attendance stands at 73.68%. Attending the next 1 class brings you back above the 75% threshold.`,
      isRead: false,
    });
  }

  if (notifAlerts.length > 0) {
    await db.insert(notifications).values(notifAlerts);
  }
}

export async function backfillStudentsWithZeroAttendance(): Promise<void> {
  const allStudents = await db.select().from(students);
  if (allStudents.length === 0) return;

  for (const st of allStudents) {
    const [{ value: attCount }] = await db
      .select({ value: count() })
      .from(attendanceRecords)
      .where(eq(attendanceRecords.studentId, st.id));

    if ((attCount ?? 0) > 0) continue;

    const currentEnrollments = await db
      .select({
        id: subjects.id,
        code: subjects.code,
        name: subjects.name,
        facultyId: subjects.facultyId,
      })
      .from(enrollments)
      .innerJoin(subjects, eq(enrollments.subjectId, subjects.id))
      .where(eq(enrollments.studentId, st.id));

    let finalSubjects = currentEnrollments;
    if (finalSubjects.length < 5) {
      const targetSubs = await selectAtLeastFiveSubjects(st.department, st.semester);
      const existingIds = new Set(finalSubjects.map((s) => s.id));
      const missing = targetSubs.filter((s) => !existingIds.has(s.id));
      if (missing.length > 0) {
        await db
          .insert(enrollments)
          .values(missing.map((s) => ({ studentId: st.id, subjectId: s.id })))
          .onConflictDoNothing();
        finalSubjects = [...finalSubjects, ...missing];
      }
    }

    await seedSampleAttendanceForStudent(st.id, st.userId, finalSubjects);
  }
}

export async function enrollNewStudentInMatchingSubjects(
  studentId: number,
  userId: number,
  department: string,
  semester: number,
  fullName: string
): Promise<void> {
  const toEnroll = await selectAtLeastFiveSubjects(department, semester);

  if (toEnroll.length > 0) {
    await db
      .insert(enrollments)
      .values(toEnroll.map((s) => ({ studentId, subjectId: s.id })))
      .onConflictDoNothing();
  }

  await seedSampleAttendanceForStudent(studentId, userId, toEnroll);

  await db.insert(notifications).values({
    userId,
    category: 'ACADEMIC_REMINDER',
    title: `Welcome to AttendEase, ${fullName}`,
    message: `Your student profile is active for ${department}, Semester ${semester}. You are enrolled in ${toEnroll.length} courses with sample attendance logs ready for demonstration.`,
    isRead: false,
  });
}
