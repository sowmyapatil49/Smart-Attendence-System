import crypto from 'crypto';
import { Router, Response } from 'express';
import { and, asc, desc, eq, ilike, inArray, isNull, or } from 'drizzle-orm';
import { db } from '../db/index.ts';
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
} from '../db/schema.ts';
import { ensureDatabaseSeeded, enrollNewStudentInMatchingSubjects } from '../db/seed.ts';
import { hashPassword, signSessionToken, verifyPassword } from '../lib/auth-crypto.ts';
import { AuthRequest, requireAuth, requireRole, UserRole } from '../middleware/auth.ts';
import {
  AttendanceStatus,
  classesNeededForTarget,
  computeAttendancePercentage,
  computeMetricsFromCounts,
  safeSkipsAllowed,
  tallyAttendanceRecords,
} from './attendance-helpers.ts';

export const apiRouter = Router();

const VALID_ATTENDANCE_STATUSES = new Set(['PRESENT', 'ABSENT', 'LATE', 'ON_LEAVE']);
const VALID_LEAVE_TYPES = new Set(['MEDICAL', 'ACADEMIC', 'PERSONAL', 'EMERGENCY']);
const VALID_ROLES = new Set<UserRole>(['STUDENT', 'FACULTY', 'ADMIN']);

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function buildFullUserProfile(userId: number) {
  const [u] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!u) return null;

  const base = {
    id: u.id,
    uid: u.uid,
    email: u.email,
    role: u.role as UserRole,
    fullName: u.fullName,
    avatarUrl: u.avatarUrl,
    isActive: u.isActive,
  };

  if (u.role === 'STUDENT') {
    const [st] = await db.select().from(students).where(eq(students.userId, u.id)).limit(1);
    return { ...base, studentProfile: st || null };
  }
  if (u.role === 'FACULTY') {
    const [fac] = await db.select().from(faculty).where(eq(faculty.userId, u.id)).limit(1);
    return { ...base, facultyProfile: fac || null };
  }
  if (u.role === 'ADMIN') {
    const [adm] = await db.select().from(admins).where(eq(admins.userId, u.id)).limit(1);
    return { ...base, adminProfile: adm || null };
  }
  return base;
}

// Ensure lazy seed before handling any API request
apiRouter.use(async (_req, res, next) => {
  try {
    await ensureDatabaseSeeded();
    next();
  } catch (error) {
    console.error('Database initialization error:', error);
    res.status(503).json({ error: 'Database is currently unavailable. Please try again.' });
  }
});

// ---------------- PUBLIC & AUTH ROUTES ----------------

apiRouter.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'attendease-api' });
});

apiRouter.get('/public/stats', async (_req, res) => {
  try {
    const [allStudents, allFaculty, allSubjects, allAttendance] = await Promise.all([
      db.select({ id: students.id, department: students.department }).from(students),
      db.select({ id: faculty.id }).from(faculty),
      db.select({ id: subjects.id }).from(subjects),
      db.select({ status: attendanceRecords.status }).from(attendanceRecords),
    ]);

    const tally = tallyAttendanceRecords(allAttendance);
    const avgPct = computeAttendancePercentage(tally.attended, tally.totalConducted);
    const deptSet = new Set(allStudents.map((s) => s.department));

    res.json({
      totalStudents: allStudents.length,
      totalFaculty: allFaculty.length,
      totalSubjects: allSubjects.length,
      departmentsCount: deptSet.size,
      institutionalAttendancePct: avgPct,
    });
  } catch (error) {
    console.error('Public stats error:', error);
    res.status(500).json({ error: 'Unable to load institutional overview.' });
  }
});

apiRouter.post('/public/contact', async (req, res) => {
  try {
    const { fullName, email, role, message } = req.body as {
      fullName?: string;
      email?: string;
      role?: string;
      message?: string;
    };

    const cleanName = typeof fullName === 'string' ? fullName.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const cleanRole = typeof role === 'string' && role.trim() ? role.trim().slice(0, 40) : 'Visitor';
    const cleanMsg = typeof message === 'string' ? message.trim() : '';

    if (cleanName.length < 2 || cleanName.length > 120) {
      return res.status(400).json({ error: 'Please enter your full name.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.length > 160) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (cleanMsg.length < 10 || cleanMsg.length > 2000) {
      return res.status(400).json({ error: 'Message must be between 10 and 2000 characters.' });
    }

    const adminUsers = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.role, 'ADMIN'));

    if (adminUsers.length > 0) {
      await db.insert(notifications).values(
        adminUsers.map((adm) => ({
          userId: adm.id,
          category: 'ACADEMIC_REMINDER',
          title: `Portal Inquiry (${cleanRole}): ${cleanName}`,
          message: `From: ${cleanEmail} — ${cleanMsg}`,
        }))
      );
    }

    res.status(201).json({ ok: true });
  } catch (error) {
    console.error('Contact inquiry error:', error);
    res.status(500).json({ error: 'Unable to submit inquiry right now. Please try again.' });
  }
});

apiRouter.get('/auth/portal-status', async (_req, res) => {
  try {
    const adminPasscodeConfigured = Boolean(
      process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0
    );
    const [adminRow] = await db
      .select({ passwordHash: users.passwordHash, email: users.email })
      .from(users)
      .where(eq(users.role, 'ADMIN'))
      .limit(1);

    const [facultyDemo] = await db
      .select({ passwordHash: users.passwordHash, email: users.email, fullName: users.fullName })
      .from(users)
      .where(eq(users.email, 'meera.nair@attendease.edu'))
      .limit(1);

    const [studentDemo] = await db
      .select({ passwordHash: users.passwordHash, email: users.email, fullName: users.fullName })
      .from(users)
      .where(eq(users.email, 'aarav.sharma@attendease.edu'))
      .limit(1);

    res.json({
      adminClaimed: adminPasscodeConfigured || Boolean(adminRow?.passwordHash),
      adminPasscodeEnvActive: adminPasscodeConfigured,
      adminEmail: adminRow?.email || 'smithakrsmitha02@gmail.com',
      facultyDemoClaimed: Boolean(facultyDemo?.passwordHash),
      facultyDemoEmail: facultyDemo?.email || 'meera.nair@attendease.edu',
      facultyDemoName: facultyDemo?.fullName || 'Dr. Meera Nair',
      studentDemoClaimed: Boolean(studentDemo?.passwordHash),
      studentDemoEmail: studentDemo?.email || 'aarav.sharma@attendease.edu',
      studentDemoName: studentDemo?.fullName || 'Aarav Sharma',
    });
  } catch (error) {
    console.error('Portal status error:', error);
    res.status(500).json({ error: 'Failed to check portal status.' });
  }
});

apiRouter.post('/auth/claim-role', async (req, res) => {
  try {
    const { role, password } = req.body as { role?: string; password?: string };
    if (!role || !password || typeof password !== 'string' || password.trim().length < 6) {
      return res.status(400).json({ error: 'Please provide a password with at least 6 characters.' });
    }

    let targetEmail = '';
    if (role === 'ADMIN') {
      if (process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0) {
        return res.status(403).json({
          error: 'Admin passcode is configured via environment settings and cannot be claimed here.',
        });
      }
      const [adm] = await db
        .select({ email: users.email })
        .from(users)
        .where(eq(users.role, 'ADMIN'))
        .limit(1);
      targetEmail = adm?.email || 'smithakrsmitha02@gmail.com';
    } else if (role === 'FACULTY') {
      targetEmail = 'meera.nair@attendease.edu';
    } else if (role === 'STUDENT') {
      targetEmail = 'aarav.sharma@attendease.edu';
    } else {
      return res.status(400).json({ error: 'Invalid portal role specified.' });
    }

    const passwordHash = hashPassword(password.trim());

    // Atomic conditional update: succeeds ONLY if passwordHash is currently NULL
    const updated = await db
      .update(users)
      .set({ passwordHash })
      .where(and(eq(users.email, targetEmail), isNull(users.passwordHash)))
      .returning();

    if (!updated.length) {
      return res.status(409).json({
        error: 'This account password has already been claimed. Please sign in with your password.',
      });
    }

    const u = updated[0];
    const token = signSessionToken({
      userId: u.id,
      email: u.email,
      role: u.role as UserRole,
    });
    const profile = await buildFullUserProfile(u.id);
    res.status(201).json({ token, user: profile });
  } catch (error) {
    console.error('Claim role error:', error);
    res.status(500).json({ error: 'Unable to claim portal credentials.' });
  }
});

apiRouter.post('/auth/register', async (req, res) => {
  try {
    const { fullName, usn, email, password, department, semester, section } = req.body as {
      fullName?: string;
      usn?: string;
      email?: string;
      password?: string;
      department?: string;
      semester?: number | string;
      section?: string;
    };

    const cleanName = typeof fullName === 'string' ? fullName.trim() : '';
    const cleanUsn = typeof usn === 'string' ? usn.trim().toUpperCase() : '';
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const cleanDept = typeof department === 'string' ? department.trim() : '';
    const cleanSection = typeof section === 'string' ? section.trim().toUpperCase() : '';
    const semNum = Number(semester);

    if (cleanName.length < 2) {
      return res.status(400).json({ error: 'Please enter your full name.' });
    }
    if (!/^[A-Z0-9]{5,20}$/.test(cleanUsn)) {
      return res
        .status(400)
        .json({ error: 'USN must be 5–20 alphanumeric characters (e.g., 1MS23CS042).' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please enter a valid college email address.' });
    }
    if (typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }
    if (!cleanDept) {
      return res.status(400).json({ error: 'Please select a department.' });
    }
    if (!Number.isInteger(semNum) || semNum < 1 || semNum > 8) {
      return res.status(400).json({ error: 'Semester must be between 1 and 8.' });
    }
    if (!cleanSection || cleanSection.length > 4) {
      return res.status(400).json({ error: 'Please select a valid section (e.g., A, B, C).' });
    }

    const existingEmail = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, cleanEmail))
      .limit(1);
    if (existingEmail.length) {
      return res.status(409).json({ error: 'An account with this college email already exists.' });
    }

    const existingUsn = await db
      .select({ id: students.id })
      .from(students)
      .where(eq(students.usn, cleanUsn))
      .limit(1);
    if (existingUsn.length) {
      return res.status(409).json({ error: 'This USN is already registered.' });
    }

    const passwordHash = hashPassword(password);
    const [createdUser] = await db
      .insert(users)
      .values({
        email: cleanEmail,
        passwordHash,
        role: 'STUDENT',
        fullName: cleanName,
      })
      .returning();

    const [createdStudent] = await db
      .insert(students)
      .values({
        userId: createdUser.id,
        usn: cleanUsn,
        department: cleanDept,
        semester: semNum,
        section: cleanSection,
        targetPercentage: 85,
      })
      .returning();

    await enrollNewStudentInMatchingSubjects(
      createdStudent.id,
      createdUser.id,
      cleanDept,
      semNum,
      cleanName
    );

    const token = signSessionToken({
      userId: createdUser.id,
      email: createdUser.email,
      role: 'STUDENT',
    });
    const profile = await buildFullUserProfile(createdUser.id);

    res.status(201).json({ token, user: profile });
  } catch (error) {
    console.error('Student registration error:', error);
    res.status(500).json({ error: 'Registration failed. Please check your details and try again.' });
  }
});

apiRouter.post('/auth/login', async (req, res) => {
  try {
    const { identifier, password, expectedRole } = req.body as {
      identifier?: string;
      password?: string;
      expectedRole?: UserRole;
    };

    const cleanId = typeof identifier === 'string' ? identifier.trim() : '';
    if (!cleanId || typeof password !== 'string' || !password) {
      return res.status(400).json({ error: 'Please enter your email/USN and password.' });
    }

    let userRecord = null;
    const lowered = cleanId.toLowerCase();

    const byEmail = await db.select().from(users).where(eq(users.email, lowered)).limit(1);
    if (byEmail.length) {
      userRecord = byEmail[0];
    } else {
      // Allow students to sign in using USN, or admins using adminCode
      const [st] = await db
        .select()
        .from(students)
        .where(eq(students.usn, cleanId.toUpperCase()))
        .limit(1);
      if (st) {
        const [u] = await db.select().from(users).where(eq(users.id, st.userId)).limit(1);
        userRecord = u || null;
      } else {
        const [adm] = await db
          .select()
          .from(admins)
          .where(eq(admins.adminCode, cleanId.toUpperCase()))
          .limit(1);
        if (adm) {
          const [u] = await db.select().from(users).where(eq(users.id, adm.userId)).limit(1);
          userRecord = u || null;
        }
      }
    }

    if (!userRecord) {
      return res.status(401).json({ error: 'Invalid credentials. Please verify your email or USN.' });
    }
    if (!userRecord.isActive) {
      return res.status(403).json({ error: 'This account has been suspended by an administrator.' });
    }
    if (expectedRole && userRecord.role !== expectedRole) {
      return res.status(403).json({
        error: `This account is registered under the ${userRecord.role.toLowerCase()} portal.`,
      });
    }

    // Admin env passcode check if configured
    if (
      userRecord.role === 'ADMIN' &&
      process.env.ADMIN_PASSCODE &&
      process.env.ADMIN_PASSCODE.trim().length > 0
    ) {
      if (!constantTimeEquals(password, process.env.ADMIN_PASSCODE.trim())) {
        return res.status(401).json({ error: 'Incorrect administrator passcode.' });
      }
    } else {
      if (!userRecord.passwordHash) {
        return res.status(401).json({
          error:
            'Password login has not been claimed for this account yet. Use First-Run Setup or Google Sign-In.',
        });
      }
      if (!verifyPassword(password, userRecord.passwordHash)) {
        return res.status(401).json({ error: 'Incorrect password. Please try again.' });
      }
    }

    const token = signSessionToken({
      userId: userRecord.id,
      email: userRecord.email,
      role: userRecord.role as UserRole,
    });
    const profile = await buildFullUserProfile(userRecord.id);
    res.json({ token, user: profile });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Sign in failed. Please try again.' });
  }
});

apiRouter.post('/auth/firebase-sync', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    if (req.dbUser) {
      // Link Firebase UID if missing
      if (req.firebaseDecoded?.uid && !req.dbUser.uid) {
        await db
          .update(users)
          .set({ uid: req.firebaseDecoded.uid })
          .where(eq(users.id, req.dbUser.id));
      }
      const profile = await buildFullUserProfile(req.dbUser.id);
      return res.json({ needsStudentProfile: false, user: profile });
    }

    if (!req.firebaseDecoded || !req.firebaseDecoded.email) {
      return res.status(400).json({ error: 'Google account email is required.' });
    }

    const emailLower = req.firebaseDecoded.email.toLowerCase();
    const { usn, department, semester, section } = req.body as {
      usn?: string;
      department?: string;
      semester?: number | string;
      section?: string;
    };

    // If new Google user hasn't provided USN/Department yet, prompt completion step
    if (!usn || !department || !semester || !section) {
      return res.json({
        needsStudentProfile: true,
        email: emailLower,
        fullName: req.firebaseDecoded.name || emailLower.split('@')[0],
      });
    }

    const cleanUsn = usn.trim().toUpperCase();
    const semNum = Number(semester);
    if (!/^[A-Z0-9]{5,20}$/.test(cleanUsn) || !Number.isInteger(semNum) || semNum < 1 || semNum > 8) {
      return res.status(400).json({ error: 'Please provide a valid USN and Semester (1–8).' });
    }

    const dupUsn = await db.select({ id: students.id }).from(students).where(eq(students.usn, cleanUsn)).limit(1);
    if (dupUsn.length) {
      return res.status(409).json({ error: 'This USN is already registered to another student.' });
    }

    const fullName = (req.firebaseDecoded.name || emailLower.split('@')[0]).trim();
    const [createdUser] = await db
      .insert(users)
      .values({
        uid: req.firebaseDecoded.uid,
        email: emailLower,
        role: 'STUDENT',
        fullName,
        avatarUrl: req.firebaseDecoded.picture || null,
      })
      .onConflictDoUpdate({
        target: users.email,
        set: { uid: req.firebaseDecoded.uid },
      })
      .returning();

    const [createdStudent] = await db
      .insert(students)
      .values({
        userId: createdUser.id,
        usn: cleanUsn,
        department: department.trim(),
        semester: semNum,
        section: section.trim().toUpperCase(),
        targetPercentage: 85,
      })
      .returning();

    await enrollNewStudentInMatchingSubjects(
      createdStudent.id,
      createdUser.id,
      department.trim(),
      semNum,
      fullName
    );

    const profile = await buildFullUserProfile(createdUser.id);
    res.status(201).json({ needsStudentProfile: false, user: profile });
  } catch (error) {
    console.error('Firebase sync error:', error);
    res.status(500).json({ error: 'Unable to sync Google account.' });
  }
});

apiRouter.get('/auth/me', requireAuth, async (req: AuthRequest, res: Response) => {
  if (!req.dbUser) {
    return res.status(401).json({ error: 'Profile not initialized.' });
  }
  try {
    const profile = await buildFullUserProfile(req.dbUser.id);
    res.json({ user: profile });
  } catch (error) {
    console.error('Auth me error:', error);
    res.status(500).json({ error: 'Failed to load user profile.' });
  }
});

// ---------------- SHARED NOTIFICATIONS ----------------

apiRouter.get('/notifications', requireAuth, async (req: AuthRequest, res: Response) => {
  if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const list = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, req.dbUser.id))
      .orderBy(desc(notifications.createdAt));
    res.json({ notifications: list });
  } catch (error) {
    console.error('Notifications fetch error:', error);
    res.status(500).json({ error: 'Failed to load notifications.' });
  }
});

apiRouter.patch('/notifications/:id/read', requireAuth, async (req: AuthRequest, res: Response) => {
  if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid notification ID.' });
  try {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.id, id), eq(notifications.userId, req.dbUser.id)));
    res.json({ ok: true });
  } catch (error) {
    console.error('Mark notification read error:', error);
    res.status(500).json({ error: 'Failed to update notification.' });
  }
});

apiRouter.post('/notifications/read-all', requireAuth, async (req: AuthRequest, res: Response) => {
  if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
  try {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.userId, req.dbUser.id));
    res.json({ ok: true });
  } catch (error) {
    console.error('Mark all notifications read error:', error);
    res.status(500).json({ error: 'Failed to mark notifications read.' });
  }
});

// ---------------- STUDENT PORTAL ROUTES ----------------

async function getStudentForUser(userId: number) {
  const [st] = await db.select().from(students).where(eq(students.userId, userId)).limit(1);
  return st || null;
}

apiRouter.get(
  '/student/dashboard',
  requireAuth,
  requireRole('STUDENT'),
  async (req: AuthRequest, res: Response) => {
    try {
      const st = await getStudentForUser(req.dbUser!.id);
      if (!st) return res.status(404).json({ error: 'Student profile not found.' });

      const enrolledRows = await db
        .select({
          subjectId: subjects.id,
          code: subjects.code,
          name: subjects.name,
          semester: subjects.semester,
          credits: subjects.credits,
          minRequiredPct: subjects.minRequiredPct,
          facultyId: subjects.facultyId,
        })
        .from(enrollments)
        .innerJoin(subjects, eq(enrollments.subjectId, subjects.id))
        .where(eq(enrollments.studentId, st.id));

      const facultyRows = await db
        .select({
          facultyId: faculty.id,
          fullName: users.fullName,
          designation: faculty.designation,
        })
        .from(faculty)
        .innerJoin(users, eq(faculty.userId, users.id));
      const facultyMap = new Map(facultyRows.map((f) => [f.facultyId, f]));

      const allRecords = await db
        .select()
        .from(attendanceRecords)
        .where(eq(attendanceRecords.studentId, st.id))
        .orderBy(desc(attendanceRecords.date), desc(attendanceRecords.id));

      const subjectSummaries = enrolledRows.map((sub) => {
        const subRecords = allRecords.filter((r) => r.subjectId === sub.subjectId);
        const metrics = computeMetricsFromCounts(tallyAttendanceRecords(subRecords));
        const fac = sub.facultyId ? facultyMap.get(sub.facultyId) : null;
        return {
          subjectId: sub.subjectId,
          code: sub.code,
          name: sub.name,
          semester: sub.semester,
          credits: sub.credits,
          minRequiredPct: sub.minRequiredPct,
          facultyName: fac?.fullName || 'Department Faculty',
          facultyDesignation: fac?.designation || 'Lecturer',
          ...metrics,
        };
      });

      const overallCounts = tallyAttendanceRecords(allRecords);
      const overallMetrics = computeMetricsFromCounts(overallCounts);

      const subjectNameMap = new Map(enrolledRows.map((s) => [s.subjectId, s]));
      const recentActivity = allRecords.slice(0, 10).map((r) => ({
        id: r.id,
        date: r.date,
        sessionSlot: r.sessionSlot,
        status: r.status,
        remarks: r.remarks,
        subjectCode: subjectNameMap.get(r.subjectId)?.code || '',
        subjectName: subjectNameMap.get(r.subjectId)?.name || '',
      }));

      // Upcoming timetable for student's department/semester/section (with enrolled-subject fallback)
      let ttRows = await db
        .select({
          id: timetables.id,
          dayOfWeek: timetables.dayOfWeek,
          startTime: timetables.startTime,
          endTime: timetables.endTime,
          room: timetables.room,
          subjectCode: subjects.code,
          subjectName: subjects.name,
        })
        .from(timetables)
        .innerJoin(subjects, eq(timetables.subjectId, subjects.id))
        .where(
          and(
            eq(timetables.department, st.department),
            eq(timetables.semester, st.semester),
            eq(timetables.section, st.section)
          )
        );

      if (ttRows.length === 0 && enrolledRows.length > 0) {
        const enrolledIds = enrolledRows.map((e) => e.subjectId);
        ttRows = await db
          .select({
            id: timetables.id,
            dayOfWeek: timetables.dayOfWeek,
            startTime: timetables.startTime,
            endTime: timetables.endTime,
            room: timetables.room,
            subjectCode: subjects.code,
            subjectName: subjects.name,
          })
          .from(timetables)
          .innerJoin(subjects, eq(timetables.subjectId, subjects.id))
          .where(inArray(timetables.subjectId, enrolledIds));
      }

      const notifRows = await db
        .select()
        .from(notifications)
        .where(eq(notifications.userId, req.dbUser!.id))
        .orderBy(desc(notifications.createdAt))
        .limit(8);

      // Weekly attendance summary (grouped by ISO week or last 4 weeks)
      const weeklyBuckets = new Map<string, Array<{ status: string }>>();
      for (const r of allRecords) {
        const d = new Date(`${r.date}T12:00:00Z`);
        // Monday-based week start
        const day = d.getUTCDay();
        const diff = d.getUTCDate() - day + (day === 0 ? -6 : 1);
        const weekStart = new Date(d.setUTCDate(diff)).toISOString().slice(0, 10);
        const arr = weeklyBuckets.get(weekStart) || [];
        arr.push(r);
        weeklyBuckets.set(weekStart, arr);
      }

      const weeklySummary = Array.from(weeklyBuckets.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .slice(-5)
        .map(([weekStart, recs]) => {
          const tally = tallyAttendanceRecords(recs);
          return {
            weekLabel: `Wk ${weekStart.slice(5)}`,
            weekStart,
            conducted: tally.totalConducted,
            attended: tally.attended,
            missed: tally.absent,
            onLeave: tally.onLeave,
            percentage: computeAttendancePercentage(tally.attended, tally.totalConducted),
          };
        });

      // Risk Predictor & Recovery Planner
      const atRiskSubjects = subjectSummaries
        .filter((s) => s.totalConducted > 0 && (s.percentage < 78 || s.statusBand !== AttendanceStatus.SAFE))
        .map((s) => ({
          subjectId: s.subjectId,
          code: s.code,
          name: s.name,
          percentage: s.percentage,
          riskLevel:
            s.percentage < 75 ? 'HIGH_RISK' : s.percentage < 80 ? 'AT_RISK' : 'WATCH',
          classesNeededFor75: s.classesNeededFor75,
          classesNeededFor80: s.classesNeededFor80,
          classesNeededForGoal: classesNeededForTarget(
            s.attended,
            s.totalConducted,
            st.targetPercentage
          ),
          safeSkipsFor75: s.safeSkipsFor75,
          projectedIfMiss2: computeAttendancePercentage(s.attended, s.totalConducted + 2),
          projectedIfAttend5: computeAttendancePercentage(s.attended + 5, s.totalConducted + 5),
        }));

      const leaveRows = await db
        .select()
        .from(leaveApplications)
        .where(eq(leaveApplications.studentId, st.id))
        .orderBy(desc(leaveApplications.createdAt));

      res.json({
        student: st,
        user: req.dbUser,
        overall: overallMetrics,
        goalNeededClasses: classesNeededForTarget(
          overallMetrics.attended,
          overallMetrics.totalConducted,
          st.targetPercentage
        ),
        goalSafeSkips: safeSkipsAllowed(
          overallMetrics.attended,
          overallMetrics.totalConducted,
          st.targetPercentage
        ),
        subjects: subjectSummaries,
        recentActivity,
        timetable: ttRows,
        notifications: notifRows,
        weeklySummary,
        atRiskSubjects,
        pendingLeavesCount: leaveRows.filter((l) => l.status === 'PENDING').length,
      });
    } catch (error) {
      console.error('Student dashboard error:', error);
      res.status(500).json({ error: 'Unable to load student dashboard.' });
    }
  }
);

apiRouter.patch(
  '/student/goal',
  requireAuth,
  requireRole('STUDENT'),
  async (req: AuthRequest, res: Response) => {
    const target = Number(req.body?.targetPercentage);
    if (!Number.isInteger(target) || target < 50 || target > 100) {
      return res.status(400).json({ error: 'Goal percentage must be an integer between 50 and 100.' });
    }
    try {
      const [updated] = await db
        .update(students)
        .set({ targetPercentage: target })
        .where(eq(students.userId, req.dbUser!.id))
        .returning();
      res.json({ student: updated });
    } catch (error) {
      console.error('Update goal error:', error);
      res.status(500).json({ error: 'Failed to update attendance goal.' });
    }
  }
);

apiRouter.patch(
  '/student/profile',
  requireAuth,
  requireRole('STUDENT'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { fullName, section, newPassword } = req.body as {
        fullName?: string;
        section?: string;
        newPassword?: string;
      };

      if (fullName !== undefined) {
        const cleanName = typeof fullName === 'string' ? fullName.trim() : '';
        if (cleanName.length < 2) {
          return res.status(400).json({ error: 'Full name must be at least 2 characters.' });
        }
        await db
          .update(users)
          .set({ fullName: cleanName })
          .where(eq(users.id, req.dbUser!.id));
      }

      if (section !== undefined) {
        const cleanSec = typeof section === 'string' ? section.trim().toUpperCase() : '';
        if (!cleanSec || cleanSec.length > 4) {
          return res.status(400).json({ error: 'Section must be 1–4 characters (e.g., A, B).' });
        }
        await db
          .update(students)
          .set({ section: cleanSec })
          .where(eq(students.userId, req.dbUser!.id));
      }

      if (newPassword !== undefined && newPassword !== '') {
        if (typeof newPassword !== 'string' || newPassword.length < 6) {
          return res.status(400).json({ error: 'New password must be at least 6 characters.' });
        }
        await db
          .update(users)
          .set({ passwordHash: hashPassword(newPassword) })
          .where(eq(users.id, req.dbUser!.id));
      }

      const profile = await buildFullUserProfile(req.dbUser!.id);
      res.json({ user: profile });
    } catch (error) {
      console.error('Update student profile error:', error);
      res.status(500).json({ error: 'Unable to update student profile.' });
    }
  }
);

apiRouter.get(
  '/student/attendance',
  requireAuth,
  requireRole('STUDENT'),
  async (req: AuthRequest, res: Response) => {
    try {
      const st = await getStudentForUser(req.dbUser!.id);
      if (!st) return res.status(404).json({ error: 'Student profile not found.' });

      const subjectIdFilter = req.query.subjectId ? Number(req.query.subjectId) : null;
      const monthFilter = typeof req.query.month === 'string' ? req.query.month.trim() : '';
      const dateFilter = typeof req.query.date === 'string' ? req.query.date.trim() : '';

      const enrolledRows = await db
        .select({
          subjectId: subjects.id,
          code: subjects.code,
          name: subjects.name,
          semester: subjects.semester,
          facultyId: subjects.facultyId,
        })
        .from(enrollments)
        .innerJoin(subjects, eq(enrollments.subjectId, subjects.id))
        .where(eq(enrollments.studentId, st.id));

      const facultyRows = await db
        .select({ facultyId: faculty.id, fullName: users.fullName })
        .from(faculty)
        .innerJoin(users, eq(faculty.userId, users.id));
      const facultyMap = new Map(facultyRows.map((f) => [f.facultyId, f.fullName]));

      const allRecords = await db
        .select()
        .from(attendanceRecords)
        .where(eq(attendanceRecords.studentId, st.id))
        .orderBy(desc(attendanceRecords.date), desc(attendanceRecords.id));

      const filteredRecords = allRecords.filter((r) => {
        if (subjectIdFilter && r.subjectId !== subjectIdFilter) return false;
        if (monthFilter && !r.date.startsWith(monthFilter)) return false;
        if (dateFilter && r.date !== dateFilter) return false;
        return true;
      });

      const subMap = new Map(enrolledRows.map((s) => [s.subjectId, s]));
      const subjectStats = enrolledRows
        .filter((s) => !subjectIdFilter || s.subjectId === subjectIdFilter)
        .map((s) => {
          const recs = filteredRecords.filter((r) => r.subjectId === s.subjectId);
          return {
            subjectId: s.subjectId,
            code: s.code,
            name: s.name,
            semester: s.semester,
            facultyName: s.facultyId ? facultyMap.get(s.facultyId) || 'Faculty' : 'Faculty',
            ...computeMetricsFromCounts(tallyAttendanceRecords(recs)),
          };
        });

      const detailedLogs = filteredRecords.map((r) => {
        const sub = subMap.get(r.subjectId);
        return {
          id: r.id,
          date: r.date,
          sessionSlot: r.sessionSlot,
          status: r.status,
          remarks: r.remarks,
          subjectId: r.subjectId,
          subjectCode: sub?.code || '',
          subjectName: sub?.name || '',
        };
      });

      res.json({ subjectStats, records: detailedLogs });
    } catch (error) {
      console.error('Student attendance filter error:', error);
      res.status(500).json({ error: 'Unable to fetch attendance records.' });
    }
  }
);

apiRouter.get(
  '/student/leaves',
  requireAuth,
  requireRole('STUDENT'),
  async (req: AuthRequest, res: Response) => {
    try {
      const st = await getStudentForUser(req.dbUser!.id);
      if (!st) return res.status(404).json({ error: 'Student profile not found.' });

      const rows = await db
        .select()
        .from(leaveApplications)
        .where(eq(leaveApplications.studentId, st.id))
        .orderBy(desc(leaveApplications.createdAt));

      const allSubjects = await db.select().from(subjects);
      const subMap = new Map(allSubjects.map((s) => [s.id, s]));

      const leaves = rows.map((l) => ({
        id: l.id,
        subjectId: l.subjectId,
        subjectCode: l.subjectId ? subMap.get(l.subjectId)?.code || null : null,
        subjectName: l.subjectId ? subMap.get(l.subjectId)?.name || null : 'All Subjects (Full Day)',
        startDate: l.startDate,
        endDate: l.endDate,
        leaveType: l.leaveType,
        reason: l.reason,
        documentName: l.documentName,
        hasDocument: Boolean(l.documentData || l.documentName),
        status: l.status,
        reviewNote: l.reviewNote,
        createdAt: l.createdAt,
        reviewedAt: l.reviewedAt,
      }));

      res.json({ leaves });
    } catch (error) {
      console.error('Student leaves error:', error);
      res.status(500).json({ error: 'Unable to load leave applications.' });
    }
  }
);

apiRouter.post(
  '/student/leaves',
  requireAuth,
  requireRole('STUDENT'),
  async (req: AuthRequest, res: Response) => {
    try {
      const st = await getStudentForUser(req.dbUser!.id);
      if (!st) return res.status(404).json({ error: 'Student profile not found.' });

      const { subjectId, startDate, endDate, leaveType, reason, documentName, documentData } =
        req.body as {
          subjectId?: number | null;
          startDate?: string;
          endDate?: string;
          leaveType?: string;
          reason?: string;
          documentName?: string | null;
          documentData?: string | null;
        };

      if (!startDate || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
        return res.status(400).json({ error: 'Please select a valid start date (YYYY-MM-DD).' });
      }
      if (!endDate || !/^\d{4}-\d{2}-\d{2}$/.test(endDate) || endDate < startDate) {
        return res.status(400).json({ error: 'End date must be on or after the start date.' });
      }
      const cleanType = typeof leaveType === 'string' ? leaveType.toUpperCase() : 'MEDICAL';
      if (!VALID_LEAVE_TYPES.has(cleanType)) {
        return res.status(400).json({ error: 'Invalid leave category.' });
      }
      const cleanReason = typeof reason === 'string' ? reason.trim() : '';
      if (cleanReason.length < 10) {
        return res
          .status(400)
          .json({ error: 'Please provide a clear reason of at least 10 characters.' });
      }

      let validSubId: number | null = null;
      if (subjectId) {
        const subIdNum = Number(subjectId);
        const [enrolled] = await db
          .select()
          .from(enrollments)
          .where(and(eq(enrollments.studentId, st.id), eq(enrollments.subjectId, subIdNum)))
          .limit(1);
        if (!enrolled) {
          return res.status(400).json({ error: 'Selected subject is not in your enrollment list.' });
        }
        validSubId = subIdNum;
      }

      let safeDocName: string | null = null;
      let safeDocData: string | null = null;
      if (documentData) {
        if (
          typeof documentData !== 'string' ||
          documentData.length > 1_400_000 ||
          !(
            documentData.startsWith('data:application/pdf;base64,') ||
            documentData.startsWith('data:image/png;base64,') ||
            documentData.startsWith('data:image/jpeg;base64,')
          )
        ) {
          return res
            .status(400)
            .json({ error: 'Supporting documents must be PDF, PNG, or JPG under 1 MB.' });
        }
        safeDocData = documentData;
        safeDocName = typeof documentName === 'string' ? documentName.slice(0, 120) : 'supporting_doc';
      }

      const [created] = await db
        .insert(leaveApplications)
        .values({
          studentId: st.id,
          subjectId: validSubId,
          startDate,
          endDate,
          leaveType: cleanType,
          reason: cleanReason,
          documentName: safeDocName,
          documentData: safeDocData,
          status: 'PENDING',
        })
        .returning();

      // Notify assigned faculty if subject-specific, or department faculty
      if (validSubId) {
        const [sub] = await db.select().from(subjects).where(eq(subjects.id, validSubId)).limit(1);
        if (sub?.facultyId) {
          const [fac] = await db
            .select()
            .from(faculty)
            .where(eq(faculty.id, sub.facultyId))
            .limit(1);
          if (fac) {
            await db.insert(notifications).values({
              userId: fac.userId,
              category: 'LEAVE_UPDATE',
              title: `New Leave Request from ${req.dbUser!.fullName} (${st.usn})`,
              message: `${cleanType} leave requested for ${startDate} to ${endDate} in ${sub.code}.`,
              isRead: false,
            });
          }
        }
      }

      res.status(201).json({ leave: created });
    } catch (error) {
      console.error('Submit leave error:', error);
      res.status(500).json({ error: 'Unable to submit leave application.' });
    }
  }
);

// ---------------- FACULTY PORTAL ROUTES ----------------

async function getFacultyForUser(userId: number) {
  const [fac] = await db.select().from(faculty).where(eq(faculty.userId, userId)).limit(1);
  return fac || null;
}

apiRouter.get(
  '/faculty/overview',
  requireAuth,
  requireRole('FACULTY', 'ADMIN'),
  async (req: AuthRequest, res: Response) => {
    try {
      const fac = await getFacultyForUser(req.dbUser!.id);
      if (!fac && req.dbUser!.role !== 'ADMIN') {
        return res.status(404).json({ error: 'Faculty profile not found.' });
      }

      const assignedSubjects =
        req.dbUser!.role === 'ADMIN'
          ? await db.select().from(subjects)
          : await db.select().from(subjects).where(eq(subjects.facultyId, fac!.id));

      const subjectIds = assignedSubjects.map((s) => s.id);

      const allEnrolled =
        subjectIds.length > 0
          ? await db.select().from(enrollments).where(inArray(enrollments.subjectId, subjectIds))
          : [];
      const allRecords =
        subjectIds.length > 0
          ? await db
              .select()
              .from(attendanceRecords)
              .where(inArray(attendanceRecords.subjectId, subjectIds))
              .orderBy(desc(attendanceRecords.date))
          : [];

      const subjectSummaries = assignedSubjects.map((sub) => {
        const subEnrolled = allEnrolled.filter((e) => e.subjectId === sub.id);
        const subRecords = allRecords.filter((r) => r.subjectId === sub.id);
        const metrics = computeMetricsFromCounts(tallyAttendanceRecords(subRecords));
        return {
          ...sub,
          enrolledCount: subEnrolled.length,
          ...metrics,
        };
      });

      const pendingLeaves = await db
        .select()
        .from(leaveApplications)
        .where(eq(leaveApplications.status, 'PENDING'));

      const relevantPendingCount =
        req.dbUser!.role === 'ADMIN'
          ? pendingLeaves.length
          : pendingLeaves.filter((l) => !l.subjectId || subjectIds.includes(l.subjectId)).length;

      res.json({
        user: req.dbUser,
        faculty: fac,
        subjects: subjectSummaries,
        pendingLeavesCount: relevantPendingCount,
      });
    } catch (error) {
      console.error('Faculty overview error:', error);
      res.status(500).json({ error: 'Unable to load faculty dashboard.' });
    }
  }
);

apiRouter.get(
  '/faculty/subjects/:subjectId/students',
  requireAuth,
  requireRole('FACULTY', 'ADMIN'),
  async (req: AuthRequest, res: Response) => {
    const subjectId = Number(req.params.subjectId);
    if (!Number.isInteger(subjectId)) return res.status(400).json({ error: 'Invalid subject ID.' });

    try {
      const [sub] = await db.select().from(subjects).where(eq(subjects.id, subjectId)).limit(1);
      if (!sub) return res.status(404).json({ error: 'Subject not found.' });

      if (req.dbUser!.role === 'FACULTY') {
        const fac = await getFacultyForUser(req.dbUser!.id);
        if (!fac || sub.facultyId !== fac.id) {
          return res.status(403).json({ error: 'You are not assigned to this subject.' });
        }
      }

      const enrolledStudents = await db
        .select({
          studentId: students.id,
          userId: users.id,
          fullName: users.fullName,
          email: users.email,
          usn: students.usn,
          semester: students.semester,
          section: students.section,
        })
        .from(enrollments)
        .innerJoin(students, eq(enrollments.studentId, students.id))
        .innerJoin(users, eq(students.userId, users.id))
        .where(eq(enrollments.subjectId, subjectId));

      const subRecords = await db
        .select()
        .from(attendanceRecords)
        .where(eq(attendanceRecords.subjectId, subjectId))
        .orderBy(desc(attendanceRecords.date));

      const dateFilter = typeof req.query.date === 'string' ? req.query.date.trim() : '';
      const slotFilter = typeof req.query.slot === 'string' ? req.query.slot.trim() : '09:00 AM';

      const roster = enrolledStudents
        .sort((a, b) => a.usn.localeCompare(b.usn))
        .map((st) => {
          const stRecords = subRecords.filter((r) => r.studentId === st.studentId);
          const metrics = computeMetricsFromCounts(tallyAttendanceRecords(stRecords));
          const existingForDate = dateFilter
            ? stRecords.find((r) => r.date === dateFilter && r.sessionSlot === slotFilter)
            : null;
          return {
            ...st,
            ...metrics,
            currentDateStatus: existingForDate?.status || null,
            currentDateRemarks: existingForDate?.remarks || '',
          };
        });

      res.json({ subject: sub, roster, recentRecords: subRecords.slice(0, 40) });
    } catch (error) {
      console.error('Faculty roster error:', error);
      res.status(500).json({ error: 'Unable to fetch subject roster.' });
    }
  }
);

apiRouter.post(
  '/faculty/attendance',
  requireAuth,
  requireRole('FACULTY', 'ADMIN'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { subjectId, date, sessionSlot, entries } = req.body as {
        subjectId?: number;
        date?: string;
        sessionSlot?: string;
        entries?: Array<{ studentId: number; status: string; remarks?: string }>;
      };

      const subId = Number(subjectId);
      if (!Number.isInteger(subId)) return res.status(400).json({ error: 'Invalid subject ID.' });
      if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return res.status(400).json({ error: 'Valid date (YYYY-MM-DD) is required.' });
      }
      const cleanSlot = typeof sessionSlot === 'string' && sessionSlot.trim() ? sessionSlot.trim() : '09:00 AM';
      if (!Array.isArray(entries) || entries.length === 0) {
        return res.status(400).json({ error: 'No attendance entries provided.' });
      }

      const [sub] = await db.select().from(subjects).where(eq(subjects.id, subId)).limit(1);
      if (!sub) return res.status(404).json({ error: 'Subject not found.' });

      let facId: number | null = null;
      if (req.dbUser!.role === 'FACULTY') {
        const fac = await getFacultyForUser(req.dbUser!.id);
        if (!fac || sub.facultyId !== fac.id) {
          return res.status(403).json({ error: 'Unauthorized: You are not assigned to edit this subject.' });
        }
        facId = fac.id;
      }

      const enrolledRows = await db
        .select({ studentId: enrollments.studentId })
        .from(enrollments)
        .where(eq(enrollments.subjectId, subId));
      const enrolledSet = new Set(enrolledRows.map((e) => e.studentId));

      const notificationsToCreate: Array<{
        userId: number;
        category: string;
        title: string;
        message: string;
      }> = [];

      for (const entry of entries) {
        const stId = Number(entry.studentId);
        if (!enrolledSet.has(stId) || !VALID_ATTENDANCE_STATUSES.has(entry.status)) {
          continue;
        }
        await db
          .insert(attendanceRecords)
          .values({
            studentId: stId,
            subjectId: subId,
            date,
            sessionSlot: cleanSlot,
            status: entry.status,
            markedByFacultyId: facId,
            remarks: typeof entry.remarks === 'string' ? entry.remarks.trim().slice(0, 200) : null,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: [
              attendanceRecords.studentId,
              attendanceRecords.subjectId,
              attendanceRecords.date,
              attendanceRecords.sessionSlot,
            ],
            set: {
              status: entry.status,
              markedByFacultyId: facId,
              remarks: typeof entry.remarks === 'string' ? entry.remarks.trim().slice(0, 200) : null,
              updatedAt: new Date(),
            },
          });

        // Recompute student's percentage for this subject and send alerts if below 75%
        const [stRow] = await db.select().from(students).where(eq(students.id, stId)).limit(1);
        if (stRow) {
          const stSubRecs = await db
            .select()
            .from(attendanceRecords)
            .where(and(eq(attendanceRecords.studentId, stId), eq(attendanceRecords.subjectId, subId)));
          const metrics = computeMetricsFromCounts(tallyAttendanceRecords(stSubRecs));

          if (entry.status === 'ABSENT' || entry.status === 'ON_LEAVE') {
            notificationsToCreate.push({
              userId: stRow.userId,
              category: 'ATTENDANCE_MARKED',
              title: `${sub.code} Attendance Recorded (${date})`,
              message: `Marked ${entry.status.replace('_', ' ')} for ${sub.name} (${cleanSlot}). Current subject attendance: ${metrics.percentage}%.`,
            });
          }

          if (metrics.percentage < 75 && metrics.totalConducted >= 3) {
            notificationsToCreate.push({
              userId: stRow.userId,
              category: 'LOW_ATTENDANCE',
              title: `Attendance Warning: ${sub.code} at ${metrics.percentage}%`,
              message: `Your attendance in ${sub.name} is below 75%. Attend ${metrics.classesNeededFor75} consecutive classes to recover.`,
            });
          }
        }
      }

      if (notificationsToCreate.length > 0) {
        await db.insert(notifications).values(notificationsToCreate);
      }

      res.json({ ok: true, updatedCount: entries.length });
    } catch (error) {
      console.error('Mark attendance error:', error);
      res.status(500).json({ error: 'Unable to save attendance records.' });
    }
  }
);

apiRouter.post(
  '/faculty/announcements',
  requireAuth,
  requireRole('FACULTY', 'ADMIN'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { subjectId, title, message } = req.body as {
        subjectId?: number;
        title?: string;
        message?: string;
      };
      const subId = Number(subjectId);
      if (!Number.isInteger(subId) || !title?.trim() || !message?.trim()) {
        return res.status(400).json({ error: 'Subject, title, and message are required.' });
      }

      const [sub] = await db.select().from(subjects).where(eq(subjects.id, subId)).limit(1);
      if (!sub) return res.status(404).json({ error: 'Subject not found.' });

      if (req.dbUser!.role === 'FACULTY') {
        const fac = await getFacultyForUser(req.dbUser!.id);
        if (!fac || sub.facultyId !== fac.id) {
          return res.status(403).json({ error: 'You are not assigned to this subject.' });
        }
      }

      const enrolled = await db
        .select({ userId: students.userId })
        .from(enrollments)
        .innerJoin(students, eq(enrollments.studentId, students.id))
        .where(eq(enrollments.subjectId, subId));

      if (enrolled.length > 0) {
        await db.insert(notifications).values(
          enrolled.map((e) => ({
            userId: e.userId,
            category: 'FACULTY_ANNOUNCEMENT',
            title: `${sub.code}: ${title.trim()}`,
            message: `${req.dbUser!.fullName} posted: ${message.trim()}`,
            isRead: false,
          }))
        );
      }

      res.status(201).json({ ok: true, notifiedCount: enrolled.length });
    } catch (error) {
      console.error('Announcement error:', error);
      res.status(500).json({ error: 'Failed to send announcement.' });
    }
  }
);

apiRouter.get(
  '/faculty/leaves',
  requireAuth,
  requireRole('FACULTY', 'ADMIN'),
  async (req: AuthRequest, res: Response) => {
    try {
      const fac = await getFacultyForUser(req.dbUser!.id);
      const assignedSubs =
        req.dbUser!.role === 'ADMIN'
          ? await db.select().from(subjects)
          : await db.select().from(subjects).where(eq(subjects.facultyId, fac!.id));
      const subIds = assignedSubs.map((s) => s.id);
      const subMap = new Map(assignedSubs.map((s) => [s.id, s]));

      const allLeaves = await db
        .select({
          id: leaveApplications.id,
          studentId: leaveApplications.studentId,
          subjectId: leaveApplications.subjectId,
          startDate: leaveApplications.startDate,
          endDate: leaveApplications.endDate,
          leaveType: leaveApplications.leaveType,
          reason: leaveApplications.reason,
          documentName: leaveApplications.documentName,
          status: leaveApplications.status,
          reviewNote: leaveApplications.reviewNote,
          createdAt: leaveApplications.createdAt,
          studentName: users.fullName,
          usn: students.usn,
          department: students.department,
          semester: students.semester,
        })
        .from(leaveApplications)
        .innerJoin(students, eq(leaveApplications.studentId, students.id))
        .innerJoin(users, eq(students.userId, users.id))
        .orderBy(desc(leaveApplications.createdAt));

      const filtered =
        req.dbUser!.role === 'ADMIN'
          ? allLeaves
          : allLeaves.filter((l) => !l.subjectId || subIds.includes(l.subjectId));

      res.json({
        leaves: filtered.map((l) => ({
          ...l,
          subjectCode: l.subjectId ? subMap.get(l.subjectId)?.code || null : null,
          subjectName: l.subjectId
            ? subMap.get(l.subjectId)?.name || null
            : 'All Subjects (Full Day)',
        })),
      });
    } catch (error) {
      console.error('Faculty leaves error:', error);
      res.status(500).json({ error: 'Unable to load leave requests.' });
    }
  }
);

apiRouter.patch(
  '/faculty/leaves/:id',
  requireAuth,
  requireRole('FACULTY', 'ADMIN'),
  async (req: AuthRequest, res: Response) => {
    const leaveId = Number(req.params.id);
    const { status, reviewNote } = req.body as { status?: string; reviewNote?: string };
    if (!Number.isInteger(leaveId) || (status !== 'APPROVED' && status !== 'REJECTED')) {
      return res.status(400).json({ error: 'Valid leave ID and status (APPROVED/REJECTED) required.' });
    }

    try {
      const [existing] = await db
        .select()
        .from(leaveApplications)
        .where(eq(leaveApplications.id, leaveId))
        .limit(1);
      if (!existing) return res.status(404).json({ error: 'Leave application not found.' });

      if (req.dbUser!.role === 'FACULTY' && existing.subjectId) {
        const fac = await getFacultyForUser(req.dbUser!.id);
        const [sub] = await db
          .select()
          .from(subjects)
          .where(eq(subjects.id, existing.subjectId))
          .limit(1);
        if (!fac || !sub || sub.facultyId !== fac.id) {
          return res.status(403).json({ error: 'Not authorized to review this subject leave.' });
        }
      }

      // IMPORTANT: Approved leave does NOT automatically add PRESENT attendance!
      const [updated] = await db
        .update(leaveApplications)
        .set({
          status,
          reviewedByUserId: req.dbUser!.id,
          reviewNote: typeof reviewNote === 'string' ? reviewNote.trim().slice(0, 300) : null,
          reviewedAt: new Date(),
        })
        .where(eq(leaveApplications.id, leaveId))
        .returning();

      const [st] = await db
        .select()
        .from(students)
        .where(eq(students.id, existing.studentId))
        .limit(1);

      if (st) {
        await db.insert(notifications).values({
          userId: st.userId,
          category: 'LEAVE_UPDATE',
          title: `Leave Application ${status === 'APPROVED' ? 'Approved' : 'Rejected'}`,
          message: `Your leave request (${existing.startDate} to ${existing.endDate}) was ${status.toLowerCase()} by ${req.dbUser!.fullName}. ${
            status === 'APPROVED'
              ? 'Note: Per institutional policy, approved leave does not automatically count as attended.'
              : ''
          }`,
          isRead: false,
        });
      }

      res.json({ leave: updated });
    } catch (error) {
      console.error('Review leave error:', error);
      res.status(500).json({ error: 'Unable to process leave decision.' });
    }
  }
);

// ---------------- AUTHORIZED STUDENT SEARCH (FACULTY & ADMIN) ----------------

apiRouter.get(
  '/students/search',
  requireAuth,
  requireRole('FACULTY', 'ADMIN'),
  async (req: AuthRequest, res: Response) => {
    try {
      const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      if (!rawQuery) {
        return res.status(400).json({ error: 'Please enter a student name or USN to search.' });
      }

      const escaped = rawQuery.replace(/[\\%_]/g, '\\$&');
      const pattern = `%${escaped}%`;

      const matched = await db
        .select({
          studentId: students.id,
          userId: users.id,
          fullName: users.fullName,
          email: users.email,
          isActive: users.isActive,
          usn: students.usn,
          department: students.department,
          semester: students.semester,
          section: students.section,
        })
        .from(students)
        .innerJoin(users, eq(students.userId, users.id))
        .where(or(ilike(users.fullName, pattern), ilike(students.usn, pattern)))
        .orderBy(asc(students.usn))
        .limit(20);

      if (matched.length === 0) {
        return res.json({ query: rawQuery, students: [] });
      }

      const studentIds = matched.map((m) => m.studentId);

      const [enrRows, attRows, facRows] = await Promise.all([
        db
          .select({
            studentId: enrollments.studentId,
            subjectId: subjects.id,
            code: subjects.code,
            name: subjects.name,
            semester: subjects.semester,
            facultyId: subjects.facultyId,
          })
          .from(enrollments)
          .innerJoin(subjects, eq(enrollments.subjectId, subjects.id))
          .where(inArray(enrollments.studentId, studentIds)),
        db
          .select()
          .from(attendanceRecords)
          .where(inArray(attendanceRecords.studentId, studentIds)),
        db
          .select({ facultyId: faculty.id, fullName: users.fullName })
          .from(faculty)
          .innerJoin(users, eq(faculty.userId, users.id)),
      ]);

      const facultyMap = new Map(facRows.map((f) => [f.facultyId, f.fullName]));

      const results = matched.map((st) => {
        const stEnrolled = enrRows
          .filter((e) => e.studentId === st.studentId)
          .sort((a, b) => a.code.localeCompare(b.code));
        const stRecords = attRows.filter((r) => r.studentId === st.studentId);
        const overall = computeMetricsFromCounts(tallyAttendanceRecords(stRecords));

        const subjectList = stEnrolled.map((sub) => {
          const subRecords = stRecords.filter((r) => r.subjectId === sub.subjectId);
          const metrics = computeMetricsFromCounts(tallyAttendanceRecords(subRecords));
          return {
            subjectId: sub.subjectId,
            code: sub.code,
            name: sub.name,
            semester: sub.semester,
            facultyName: sub.facultyId ? facultyMap.get(sub.facultyId) || 'Faculty' : 'Faculty',
            ...metrics,
          };
        });

        return {
          studentId: st.studentId,
          userId: st.userId,
          fullName: st.fullName,
          email: st.email,
          usn: st.usn,
          branch: st.department,
          department: st.department,
          semester: st.semester,
          section: st.section,
          isActive: st.isActive,
          overall,
          subjects: subjectList,
        };
      });

      res.json({ query: rawQuery, students: results });
    } catch (error) {
      console.error('Student search error:', error);
      res.status(500).json({ error: 'Unable to search student records.' });
    }
  }
);

// ---------------- ADMIN PORTAL ROUTES ----------------

apiRouter.get(
  '/admin/overview',
  requireAuth,
  requireRole('ADMIN'),
  async (_req: AuthRequest, res: Response) => {
    try {
      const [allUsers, allStudents, allFaculty, allSubjects, allAttendance, allLeaves] =
        await Promise.all([
          db.select().from(users),
          db.select().from(students),
          db.select().from(faculty),
          db.select().from(subjects),
          db.select().from(attendanceRecords),
          db.select().from(leaveApplications),
        ]);

      const overallTally = tallyAttendanceRecords(allAttendance);
      const overallPct = computeAttendancePercentage(
        overallTally.attended,
        overallTally.totalConducted
      );

      // Department breakdown
      const deptMap = new Map<string, { dept: string; students: number; subjects: number; attended: number; conducted: number }>();
      for (const s of allStudents) {
        const cur = deptMap.get(s.department) || {
          dept: s.department,
          students: 0,
          subjects: 0,
          attended: 0,
          conducted: 0,
        };
        cur.students += 1;
        deptMap.set(s.department, cur);
      }
      const subDeptMap = new Map(allSubjects.map((s) => [s.id, s.department]));
      for (const sub of allSubjects) {
        const cur = deptMap.get(sub.department) || {
          dept: sub.department,
          students: 0,
          subjects: 0,
          attended: 0,
          conducted: 0,
        };
        cur.subjects += 1;
        deptMap.set(sub.department, cur);
      }
      for (const rec of allAttendance) {
        const dName = subDeptMap.get(rec.subjectId);
        if (!dName) continue;
        const cur = deptMap.get(dName);
        if (!cur) continue;
        cur.conducted += 1;
        if (rec.status === 'PRESENT' || rec.status === 'LATE') cur.attended += 1;
      }

      const departments = Array.from(deptMap.values()).map((d) => ({
        ...d,
        attendancePct: computeAttendancePercentage(d.attended, d.conducted),
      }));

      // Subject analytics
      const subjectAnalytics = allSubjects.map((sub) => {
        const recs = allAttendance.filter((r) => r.subjectId === sub.id);
        const tally = tallyAttendanceRecords(recs);
        return {
          id: sub.id,
          code: sub.code,
          name: sub.name,
          department: sub.department,
          semester: sub.semester,
          ...computeMetricsFromCounts(tally),
        };
      });

      // Daily & Monthly trends
      const dailyBuckets = new Map<string, Array<{ status: string }>>();
      const monthlyBuckets = new Map<string, Array<{ status: string }>>();
      for (const rec of allAttendance) {
        const dArr = dailyBuckets.get(rec.date) || [];
        dArr.push(rec);
        dailyBuckets.set(rec.date, dArr);

        const month = rec.date.slice(0, 7);
        const mArr = monthlyBuckets.get(month) || [];
        mArr.push(rec);
        monthlyBuckets.set(month, mArr);
      }

      const dailyReport = Array.from(dailyBuckets.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .slice(-14)
        .map(([date, recs]) => {
          const t = tallyAttendanceRecords(recs);
          return {
            date,
            conducted: t.totalConducted,
            attended: t.attended,
            absent: t.absent,
            onLeave: t.onLeave,
            percentage: computeAttendancePercentage(t.attended, t.totalConducted),
          };
        });

      const monthlyReport = Array.from(monthlyBuckets.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([month, recs]) => {
          const t = tallyAttendanceRecords(recs);
          return {
            month,
            conducted: t.totalConducted,
            attended: t.attended,
            absent: t.absent,
            onLeave: t.onLeave,
            percentage: computeAttendancePercentage(t.attended, t.totalConducted),
          };
        });

      // Students performance summary
      const userMap = new Map(allUsers.map((u) => [u.id, u]));
      const studentPerformance = allStudents.map((st) => {
        const u = userMap.get(st.userId);
        const recs = allAttendance.filter((r) => r.studentId === st.id);
        const metrics = computeMetricsFromCounts(tallyAttendanceRecords(recs));
        return {
          studentId: st.id,
          userId: st.userId,
          fullName: u?.fullName || '',
          email: u?.email || '',
          isActive: u?.isActive ?? true,
          usn: st.usn,
          department: st.department,
          semester: st.semester,
          section: st.section,
          ...metrics,
        };
      });

      res.json({
        counts: {
          students: allStudents.length,
          faculty: allFaculty.length,
          subjects: allSubjects.length,
          departments: deptMap.size,
          pendingLeaves: allLeaves.filter((l) => l.status === 'PENDING').length,
          overallAttendancePct: overallPct,
          totalRecords: allAttendance.length,
        },
        departments,
        subjectAnalytics,
        dailyReport,
        monthlyReport,
        studentPerformance,
      });
    } catch (error) {
      console.error('Admin overview error:', error);
      res.status(500).json({ error: 'Unable to load admin overview.' });
    }
  }
);

apiRouter.get(
  '/admin/faculty',
  requireAuth,
  requireRole('ADMIN'),
  async (_req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select({
          id: faculty.id,
          userId: users.id,
          fullName: users.fullName,
          email: users.email,
          isActive: users.isActive,
          employeeCode: faculty.employeeCode,
          department: faculty.department,
          designation: faculty.designation,
        })
        .from(faculty)
        .innerJoin(users, eq(faculty.userId, users.id));
      res.json({ faculty: rows });
    } catch (error) {
      console.error('Admin faculty list error:', error);
      res.status(500).json({ error: 'Unable to fetch faculty directory.' });
    }
  }
);

apiRouter.post(
  '/admin/faculty',
  requireAuth,
  requireRole('ADMIN'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { fullName, email, password, employeeCode, department, designation } = req.body as {
        fullName?: string;
        email?: string;
        password?: string;
        employeeCode?: string;
        department?: string;
        designation?: string;
      };
      if (!fullName?.trim() || !email?.trim() || !password || password.length < 6 || !employeeCode?.trim() || !department?.trim()) {
        return res.status(400).json({ error: 'All faculty fields and a 6+ character password are required.' });
      }
      const cleanEmail = email.trim().toLowerCase();
      const dup = await db.select({ id: users.id }).from(users).where(eq(users.email, cleanEmail)).limit(1);
      if (dup.length) return res.status(409).json({ error: 'Email already registered.' });

      const [u] = await db
        .insert(users)
        .values({
          email: cleanEmail,
          passwordHash: hashPassword(password),
          role: 'FACULTY',
          fullName: fullName.trim(),
        })
        .returning();

      const [fac] = await db
        .insert(faculty)
        .values({
          userId: u.id,
          employeeCode: employeeCode.trim().toUpperCase(),
          department: department.trim(),
          designation: designation?.trim() || 'Assistant Professor',
        })
        .returning();

      res.status(201).json({ faculty: { ...fac, fullName: u.fullName, email: u.email } });
    } catch (error) {
      console.error('Create faculty error:', error);
      res.status(500).json({ error: 'Failed to create faculty account.' });
    }
  }
);

apiRouter.get(
  '/admin/subjects',
  requireAuth,
  requireRole('ADMIN'),
  async (_req: AuthRequest, res: Response) => {
    try {
      const allSubs = await db.select().from(subjects).orderBy(subjects.code);
      const facList = await db
        .select({ id: faculty.id, fullName: users.fullName })
        .from(faculty)
        .innerJoin(users, eq(faculty.userId, users.id));
      const facMap = new Map(facList.map((f) => [f.id, f.fullName]));

      res.json({
        subjects: allSubs.map((s) => ({
          ...s,
          facultyName: s.facultyId ? facMap.get(s.facultyId) || 'Unassigned' : 'Unassigned',
        })),
      });
    } catch (error) {
      console.error('Admin subjects error:', error);
      res.status(500).json({ error: 'Unable to fetch subjects.' });
    }
  }
);

apiRouter.post(
  '/admin/subjects',
  requireAuth,
  requireRole('ADMIN'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { code, name, department, semester, credits, facultyId } = req.body as {
        code?: string;
        name?: string;
        department?: string;
        semester?: number;
        credits?: number;
        facultyId?: number | null;
      };
      const cleanCode = typeof code === 'string' ? code.trim().toUpperCase() : '';
      const cleanName = typeof name === 'string' ? name.trim() : '';
      const cleanDept = typeof department === 'string' ? department.trim() : '';
      const semNum = Number(semester);
      const credNum = Number(credits || 4);

      if (!cleanCode || !cleanName || !cleanDept || !Number.isInteger(semNum) || semNum < 1 || semNum > 8) {
        return res.status(400).json({ error: 'Valid subject code, name, department, and semester are required.' });
      }

      const [created] = await db
        .insert(subjects)
        .values({
          code: cleanCode,
          name: cleanName,
          department: cleanDept,
          semester: semNum,
          credits: credNum,
          facultyId: facultyId ? Number(facultyId) : null,
          minRequiredPct: 75,
        })
        .returning();

      // Auto-enroll matching students
      const matchingStudents = await db
        .select({ id: students.id })
        .from(students)
        .where(and(eq(students.department, cleanDept), eq(students.semester, semNum)));
      if (matchingStudents.length > 0) {
        await db
          .insert(enrollments)
          .values(matchingStudents.map((st) => ({ studentId: st.id, subjectId: created.id })))
          .onConflictDoNothing();
      }

      res.status(201).json({ subject: created });
    } catch (error) {
      console.error('Create subject error:', error);
      res.status(500).json({ error: 'Unable to create subject (ensure code is unique).' });
    }
  }
);

apiRouter.patch(
  '/admin/subjects/:id',
  requireAuth,
  requireRole('ADMIN'),
  async (req: AuthRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid subject ID.' });

    try {
      const { code, name, department, semester, credits, facultyId } = req.body as {
        code?: string;
        name?: string;
        department?: string;
        semester?: number;
        credits?: number;
        facultyId?: number | null;
      };

      const [existing] = await db.select().from(subjects).where(eq(subjects.id, id)).limit(1);
      if (!existing) return res.status(404).json({ error: 'Subject not found.' });

      const cleanCode =
        typeof code === 'string' && code.trim() ? code.trim().toUpperCase() : existing.code;
      const cleanName = typeof name === 'string' && name.trim() ? name.trim() : existing.name;
      const cleanDept =
        typeof department === 'string' && department.trim()
          ? department.trim()
          : existing.department;
      const semNum = semester !== undefined ? Number(semester) : existing.semester;
      const credNum = credits !== undefined ? Number(credits) : existing.credits;

      if (!Number.isInteger(semNum) || semNum < 1 || semNum > 8) {
        return res.status(400).json({ error: 'Semester must be between 1 and 8.' });
      }
      if (!Number.isInteger(credNum) || credNum < 1 || credNum > 10) {
        return res.status(400).json({ error: 'Credits must be between 1 and 10.' });
      }

      let resolvedFacultyId = existing.facultyId;
      if (facultyId !== undefined) {
        if (facultyId === null || String(facultyId) === '') {
          resolvedFacultyId = null;
        } else {
          const parsedFacId = Number(facultyId);
          if (!Number.isInteger(parsedFacId)) {
            return res.status(400).json({ error: 'Invalid faculty ID.' });
          }
          const [facExists] = await db
            .select({ id: faculty.id })
            .from(faculty)
            .where(eq(faculty.id, parsedFacId))
            .limit(1);
          if (!facExists) {
            return res.status(404).json({ error: 'Assigned faculty member not found.' });
          }
          resolvedFacultyId = parsedFacId;
        }
      }

      const [updated] = await db
        .update(subjects)
        .set({
          code: cleanCode,
          name: cleanName,
          department: cleanDept,
          semester: semNum,
          credits: credNum,
          facultyId: resolvedFacultyId,
        })
        .where(eq(subjects.id, id))
        .returning();

      // Auto-enroll matching students if department or semester changed
      const matchingStudents = await db
        .select({ id: students.id })
        .from(students)
        .where(and(eq(students.department, cleanDept), eq(students.semester, semNum)));
      if (matchingStudents.length > 0) {
        await db
          .insert(enrollments)
          .values(matchingStudents.map((st) => ({ studentId: st.id, subjectId: updated.id })))
          .onConflictDoNothing();
      }

      let facultyName = 'Unassigned';
      if (updated.facultyId) {
        const [facUser] = await db
          .select({ fullName: users.fullName })
          .from(faculty)
          .innerJoin(users, eq(faculty.userId, users.id))
          .where(eq(faculty.id, updated.facultyId))
          .limit(1);
        if (facUser) facultyName = facUser.fullName;
      }

      res.json({ subject: { ...updated, facultyName } });
    } catch (error) {
      console.error('Update subject error:', error);
      res.status(500).json({ error: 'Unable to update subject (ensure code is unique).' });
    }
  }
);

apiRouter.patch(
  '/admin/students/:id',
  requireAuth,
  requireRole('ADMIN'),
  async (req: AuthRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid student ID.' });

    try {
      const { department, semester, section, fullName } = req.body as {
        department?: string;
        semester?: number;
        section?: string;
        fullName?: string;
      };

      const [existing] = await db.select().from(students).where(eq(students.id, id)).limit(1);
      if (!existing) return res.status(404).json({ error: 'Student not found.' });

      const cleanDept =
        typeof department === 'string' && department.trim()
          ? department.trim()
          : existing.department;
      const semNum = semester !== undefined ? Number(semester) : existing.semester;
      const cleanSection =
        typeof section === 'string' && section.trim()
          ? section.trim().toUpperCase().slice(0, 4)
          : existing.section;

      if (!Number.isInteger(semNum) || semNum < 1 || semNum > 8) {
        return res.status(400).json({ error: 'Semester must be between 1 and 8.' });
      }

      const [updatedStudent] = await db
        .update(students)
        .set({
          department: cleanDept,
          semester: semNum,
          section: cleanSection,
        })
        .where(eq(students.id, id))
        .returning();

      if (typeof fullName === 'string' && fullName.trim().length >= 2) {
        await db
          .update(users)
          .set({ fullName: fullName.trim() })
          .where(eq(users.id, existing.userId));
      }

      const matchingSubjects = await db
        .select({ id: subjects.id })
        .from(subjects)
        .where(and(eq(subjects.department, cleanDept), eq(subjects.semester, semNum)));
      if (matchingSubjects.length > 0) {
        await db
          .insert(enrollments)
          .values(matchingSubjects.map((sub) => ({ studentId: id, subjectId: sub.id })))
          .onConflictDoNothing();
      }

      res.json({ student: updatedStudent });
    } catch (error) {
      console.error('Update student error:', error);
      res.status(500).json({ error: 'Failed to update student branch/semester details.' });
    }
  }
);

apiRouter.delete(
  '/admin/subjects/:id',
  requireAuth,
  requireRole('ADMIN'),
  async (req: AuthRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid subject ID.' });
    try {
      await db.delete(subjects).where(eq(subjects.id, id));
      res.json({ ok: true });
    } catch (error) {
      console.error('Delete subject error:', error);
      res.status(500).json({ error: 'Failed to delete subject.' });
    }
  }
);

apiRouter.get(
  '/admin/users',
  requireAuth,
  requireRole('ADMIN'),
  async (_req: AuthRequest, res: Response) => {
    try {
      const allUsers = await db
        .select({
          id: users.id,
          email: users.email,
          fullName: users.fullName,
          role: users.role,
          isActive: users.isActive,
          createdAt: users.createdAt,
        })
        .from(users)
        .orderBy(users.id);
      res.json({ users: allUsers });
    } catch (error) {
      console.error('Admin users list error:', error);
      res.status(500).json({ error: 'Unable to fetch user accounts.' });
    }
  }
);

apiRouter.patch(
  '/admin/users/:id/role',
  requireAuth,
  requireRole('ADMIN'),
  async (req: AuthRequest, res: Response) => {
    const id = Number(req.params.id);
    const { role, isActive } = req.body as { role?: UserRole; isActive?: boolean };
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid user ID.' });
    if (id === req.dbUser!.id && isActive === false) {
      return res.status(400).json({ error: 'You cannot deactivate your own active admin account.' });
    }

    try {
      const updates: Partial<{ role: string; isActive: boolean }> = {};
      if (role && VALID_ROLES.has(role)) updates.role = role;
      if (typeof isActive === 'boolean') updates.isActive = isActive;

      const [updated] = await db.update(users).set(updates).where(eq(users.id, id)).returning();
      if (!updated) return res.status(404).json({ error: 'User not found.' });

      // Ensure corresponding profile row exists if role elevated
      if (role === 'FACULTY') {
        const [fac] = await db.select().from(faculty).where(eq(faculty.userId, id)).limit(1);
        if (!fac) {
          await db.insert(faculty).values({
            userId: id,
            employeeCode: `FAC-AUTO-${id}`,
            department: 'Computer Science & Engineering',
            designation: 'Lecturer',
          });
        }
      } else if (role === 'ADMIN') {
        const [adm] = await db.select().from(admins).where(eq(admins.userId, id)).limit(1);
        if (!adm) {
          await db.insert(admins).values({
            userId: id,
            adminCode: `ADM-AUTO-${id}`,
            officeTitle: 'Academic Administration',
          });
        }
      }

      res.json({
        user: {
          id: updated.id,
          email: updated.email,
          fullName: updated.fullName,
          role: updated.role,
          isActive: updated.isActive,
        },
      });
    } catch (error) {
      console.error('Update user role error:', error);
      res.status(500).json({ error: 'Failed to update user permissions.' });
    }
  }
);

apiRouter.post(
  '/admin/reminders',
  requireAuth,
  requireRole('ADMIN'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { title, message, targetRole } = req.body as {
        title?: string;
        message?: string;
        targetRole?: 'STUDENT' | 'FACULTY' | 'ALL';
      };
      if (!title?.trim() || !message?.trim()) {
        return res.status(400).json({ error: 'Reminder title and message are required.' });
      }
      const targetUsers =
        targetRole === 'STUDENT' || targetRole === 'FACULTY'
          ? await db.select({ id: users.id }).from(users).where(eq(users.role, targetRole))
          : await db.select({ id: users.id }).from(users).where(or(eq(users.role, 'STUDENT'), eq(users.role, 'FACULTY')));

      if (targetUsers.length > 0) {
        await db.insert(notifications).values(
          targetUsers.map((u) => ({
            userId: u.id,
            category: 'ACADEMIC_REMINDER',
            title: title.trim(),
            message: message.trim(),
            isRead: false,
          }))
        );
      }

      res.status(201).json({ ok: true, sentCount: targetUsers.length });
    } catch (error) {
      console.error('Broadcast reminder error:', error);
      res.status(500).json({ error: 'Unable to broadcast academic reminder.' });
    }
  }
);

apiRouter.use((_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});
