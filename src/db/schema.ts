import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').unique(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash'),
  role: text('role').notNull().default('STUDENT'), // STUDENT | FACULTY | ADMIN
  fullName: text('full_name').notNull(),
  avatarUrl: text('avatar_url'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const students = pgTable('students', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  usn: text('usn').notNull().unique(),
  department: text('department').notNull(),
  semester: integer('semester').notNull(),
  section: text('section').notNull(),
  targetPercentage: integer('target_percentage').notNull().default(85),
  academicYear: text('academic_year').notNull().default('2026-27'),
});

export const faculty = pgTable('faculty', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  employeeCode: text('employee_code').notNull().unique(),
  department: text('department').notNull(),
  designation: text('designation').notNull(),
});

export const admins = pgTable('admins', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  adminCode: text('admin_code').notNull().unique(),
  officeTitle: text('office_title').notNull().default('Office of Academic Records'),
});

export const subjects = pgTable('subjects', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  department: text('department').notNull(),
  semester: integer('semester').notNull(),
  credits: integer('credits').notNull().default(4),
  facultyId: integer('faculty_id').references(() => faculty.id, { onDelete: 'set null' }),
  minRequiredPct: integer('min_required_pct').notNull().default(75),
});

export const enrollments = pgTable(
  'enrollments',
  {
    id: serial('id').primaryKey(),
    studentId: integer('student_id')
      .references(() => students.id, { onDelete: 'cascade' })
      .notNull(),
    subjectId: integer('subject_id')
      .references(() => subjects.id, { onDelete: 'cascade' })
      .notNull(),
    enrolledAt: timestamp('enrolled_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('enrollments_student_subject_idx').on(table.studentId, table.subjectId)]
);

export const attendanceRecords = pgTable(
  'attendance_records',
  {
    id: serial('id').primaryKey(),
    studentId: integer('student_id')
      .references(() => students.id, { onDelete: 'cascade' })
      .notNull(),
    subjectId: integer('subject_id')
      .references(() => subjects.id, { onDelete: 'cascade' })
      .notNull(),
    date: text('date').notNull(), // YYYY-MM-DD
    sessionSlot: text('session_slot').notNull().default('09:00 AM'),
    status: text('status').notNull(), // PRESENT | ABSENT | LATE | ON_LEAVE
    markedByFacultyId: integer('marked_by_faculty_id').references(() => faculty.id, {
      onDelete: 'set null',
    }),
    remarks: text('remarks'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('attendance_student_subject_date_slot_idx').on(
      table.studentId,
      table.subjectId,
      table.date,
      table.sessionSlot
    ),
  ]
);

export const leaveApplications = pgTable('leave_applications', {
  id: serial('id').primaryKey(),
  studentId: integer('student_id')
    .references(() => students.id, { onDelete: 'cascade' })
    .notNull(),
  subjectId: integer('subject_id').references(() => subjects.id, { onDelete: 'set null' }),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  leaveType: text('leave_type').notNull().default('MEDICAL'),
  reason: text('reason').notNull(),
  documentName: text('document_name'),
  documentData: text('document_data'),
  status: text('status').notNull().default('PENDING'), // PENDING | APPROVED | REJECTED
  reviewedByUserId: integer('reviewed_by_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  reviewNote: text('review_note'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  reviewedAt: timestamp('reviewed_at'),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  category: text('category').notNull(), // LOW_ATTENDANCE | SUBJECT_WARNING | LEAVE_UPDATE | ATTENDANCE_MARKED | FACULTY_ANNOUNCEMENT | ACADEMIC_REMINDER
  title: text('title').notNull(),
  message: text('message').notNull(),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const timetables = pgTable('timetables', {
  id: serial('id').primaryKey(),
  subjectId: integer('subject_id')
    .references(() => subjects.id, { onDelete: 'cascade' })
    .notNull(),
  department: text('department').notNull(),
  semester: integer('semester').notNull(),
  section: text('section').notNull(),
  dayOfWeek: text('day_of_week').notNull(), // MONDAY..SATURDAY
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  room: text('room').notNull(),
});

// Relations
export const usersRelations = relations(users, ({ one, many }) => ({
  studentProfile: one(students, {
    fields: [users.id],
    references: [students.userId],
  }),
  facultyProfile: one(faculty, {
    fields: [users.id],
    references: [faculty.userId],
  }),
  adminProfile: one(admins, {
    fields: [users.id],
    references: [admins.userId],
  }),
  notifications: many(notifications),
}));

export const studentsRelations = relations(students, ({ one, many }) => ({
  user: one(users, {
    fields: [students.userId],
    references: [users.id],
  }),
  enrollments: many(enrollments),
  attendanceRecords: many(attendanceRecords),
  leaveApplications: many(leaveApplications),
}));

export const facultyRelations = relations(faculty, ({ one, many }) => ({
  user: one(users, {
    fields: [faculty.userId],
    references: [users.id],
  }),
  subjects: many(subjects),
}));

export const subjectsRelations = relations(subjects, ({ one, many }) => ({
  faculty: one(faculty, {
    fields: [subjects.facultyId],
    references: [faculty.id],
  }),
  enrollments: many(enrollments),
  attendanceRecords: many(attendanceRecords),
  timetables: many(timetables),
}));
