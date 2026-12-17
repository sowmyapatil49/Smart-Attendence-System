import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  BookOpen,
  Calculator,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  GraduationCap,
  Layers,
  Mail,
  MapPin,
  Menu,
  Phone,
  Send,
  ShieldCheck,
  Target,
  TrendingUp,
  X,
} from 'lucide-react';
import { AttendanceStatus, UserRole } from '../types/attendease';
import { apiRequest } from '../utils/api';

interface LandingPageProps {
  onOpenAuth: (mode: 'login' | 'register', role?: UserRole) => void;
}

interface PublicStats {
  totalStudents: number;
  totalFaculty: number;
  totalSubjects: number;
  departmentsCount: number;
  institutionalAttendancePct: number;
}

const PREVIEW_SUBJECTS = [
  { code: 'CS501', name: 'Database Management Systems', attended: 20, conducted: 22, pct: 90.9, band: AttendanceStatus.SAFE },
  { code: 'CS502', name: 'Operating Systems', attended: 16, conducted: 20, pct: 80.0, band: AttendanceStatus.WARNING },
  { code: 'CS503', name: 'Computer Networks', attended: 13, conducted: 21, pct: 61.9, band: AttendanceStatus.SHORTAGE },
  { code: 'CS504', name: 'Software Engineering', attended: 17, conducted: 19, pct: 89.5, band: AttendanceStatus.SAFE },
  { code: 'CS505', name: 'Machine Learning Foundations', attended: 14, conducted: 19, pct: 73.7, band: AttendanceStatus.SHORTAGE },
];

const HERO_PILLARS = [
  {
    title: 'Attendance Overview',
    metric: 'Live Ledger',
    detail: 'Instant subject-wise percentages and semester standing.',
    icon: BarChart3,
    tint: 'bg-[#EFF6FF] text-[#4F46E5]',
  },
  {
    title: 'Smart Recovery Planning',
    metric: '75% · 80% · 85%',
    detail: 'Exact consecutive classes needed and safe skip buffers.',
    icon: Target,
    tint: 'bg-[#EDE9FE] text-[#8B5CF6]',
  },
  {
    title: 'Real-Time Monitoring',
    metric: 'Rule-Based Alerts',
    detail: 'Early risk warnings before dropping below eligibility.',
    icon: Activity,
    tint: 'bg-teal-50 text-[#14B8A6]',
  },
  {
    title: 'Academic Progress',
    metric: 'PDF & CSV Ready',
    detail: 'Weekly trends, monthly logs, and verified leave tracking.',
    icon: TrendingUp,
    tint: 'bg-indigo-50 text-[#312E81]',
  },
];

const TECH_STACK = [
  'React 19',
  'TypeScript',
  'Tailwind CSS',
  'Recharts Analytics',
  'Express REST API',
  'PostgreSQL + Drizzle ORM',
  'PDF / CSV Reporting',
];

export const LandingPage: React.FC<LandingPageProps> = ({ onOpenAuth }) => {
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [previewFilter, setPreviewFilter] = useState<'all' | 'below75' | '75to84' | '85plus'>('all');
  const [aboutImgError, setAboutImgError] = useState(false);

  // Contact form state
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactRole, setContactRole] = useState('Student');
  const [contactMsg, setContactMsg] = useState('');
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [contactSubmitted, setContactSubmitted] = useState(false);

  useEffect(() => {
    apiRequest<PublicStats>('/api/public/stats')
      .then(setStats)
      .catch(() => {
        setStats({
          totalStudents: 11,
          totalFaculty: 3,
          totalSubjects: 8,
          departmentsCount: 2,
          institutionalAttendancePct: 81.4,
        });
      });
  }, []);

  const filteredPreview = PREVIEW_SUBJECTS.filter((s) => {
    if (previewFilter === 'below75') return s.pct < 75;
    if (previewFilter === '75to84') return s.pct >= 75 && s.pct < 85;
    if (previewFilter === '85plus') return s.pct >= 85;
    return true;
  });

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactError(null);
    if (contactName.trim().length < 2) {
      setContactError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      setContactError('Please enter a valid email address.');
      return;
    }
    if (contactMsg.trim().length < 10) {
      setContactError('Please include a brief message (at least 10 characters).');
      return;
    }
    setContactSubmitting(true);
    try {
      await apiRequest('/api/public/contact', {
        method: 'POST',
        body: {
          fullName: contactName.trim(),
          email: contactEmail.trim(),
          role: contactRole,
          message: contactMsg.trim(),
        },
      });
      setContactSubmitted(true);
      setContactName('');
      setContactEmail('');
      setContactMsg('');
    } catch (err) {
      setContactError(err instanceof Error ? err.message : 'Unable to send inquiry right now.');
    } finally {
      setContactSubmitting(false);
    }
  };

  // Hero progress ring geometry
  const heroPct = stats ? stats.institutionalAttendancePct : 81.4;
  const ringRadius = 38;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc - (Math.min(100, heroPct) / 100) * ringCirc;

  return (
    <div className="attendease-canvas min-h-screen text-[#312E81]">
      {/* Top Bar Contract: 3 clean zones separated by gap-8 */}
      <header className="sticky top-0 z-40 border-b border-indigo-100/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <a
            href="#home"
            className="flex items-center gap-2.5 font-display text-xl font-bold tracking-tight text-[#312E81] whitespace-nowrap shrink-0"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#4F46E5] to-[#8B5CF6] text-white shadow-sm shadow-[#4F46E5]/30">
              <GraduationCap className="h-5 w-5" />
            </span>
            <span>AttendEase</span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a
              href="#home"
              className="hover:text-[#4F46E5] transition-colors whitespace-nowrap shrink-0"
            >
              Home
            </a>
            <a
              href="#features"
              className="hover:text-[#4F46E5] transition-colors whitespace-nowrap shrink-0"
            >
              Features
            </a>
            <a
              href="#about"
              className="hover:text-[#4F46E5] transition-colors whitespace-nowrap shrink-0"
            >
              About
            </a>
            <a
              href="#contact"
              className="hover:text-[#4F46E5] transition-colors whitespace-nowrap shrink-0"
            >
              Contact
            </a>
            <button
              type="button"
              onClick={() => onOpenAuth('login', 'STUDENT')}
              className="hover:text-[#4F46E5] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#4F46E5] rounded-md px-1"
            >
              Login
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth('register', 'STUDENT')}
              className="hidden sm:inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#8B5CF6] px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-[#4F46E5]/25 hover:brightness-105 hover:-translate-y-0.5 active:translate-y-0 transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5]"
            >
              Get Started
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="inline-flex md:hidden items-center justify-center rounded-xl border border-indigo-200 p-2 text-[#312E81] hover:bg-[#EFF6FF]"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-indigo-100 bg-white px-6 py-4 md:hidden">
            <div className="flex flex-col gap-3 text-sm font-medium text-slate-700">
              <a
                href="#home"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1.5 hover:text-[#4F46E5]"
              >
                Home
              </a>
              <a
                href="#features"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1.5 hover:text-[#4F46E5]"
              >
                Features
              </a>
              <a
                href="#about"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1.5 hover:text-[#4F46E5]"
              >
                About
              </a>
              <a
                href="#contact"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1.5 hover:text-[#4F46E5]"
              >
                Contact
              </a>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuth('login', 'STUDENT');
                }}
                className="py-1.5 text-left hover:text-[#4F46E5]"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuth('register', 'STUDENT');
                }}
                className="mt-1 inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#8B5CF6] px-4 py-2.5 text-sm font-semibold text-white shadow-sm"
              >
                Get Started
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section id="home" className="mx-auto max-w-7xl px-6 pt-12 pb-12 lg:pt-16 lg:pb-16">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="flex flex-col justify-center lg:col-span-6"
          >
            <p className="text-sm font-semibold text-[#8B5CF6]">
              Smart Student Attendance Management System
            </p>
            <h1
              className="mt-3 font-display font-bold tracking-tight text-[#312E81]"
              style={{
                fontSize: 'clamp(2.25rem, 4vw, 3.6rem)',
                lineHeight: 1.08,
                textWrap: 'balance',
              }}
            >
              Your Attendance, Your Progress, Your Future.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              One intelligent platform to track attendance, predict eligibility, plan recovery and
              stay ahead throughout your semester.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <a
                href="#features"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#8B5CF6] px-6 py-3 text-sm font-semibold text-white shadow-md shadow-[#4F46E5]/25 hover:brightness-105 hover:-translate-y-0.5 active:translate-y-0 transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5]"
              >
                <span>Explore Features</span>
                <ArrowRight className="h-4 w-4" />
              </a>
              <button
                type="button"
                onClick={() => onOpenAuth('login', 'STUDENT')}
                className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-white px-6 py-3 text-sm font-semibold text-[#312E81] shadow-xs hover:bg-[#EFF6FF] hover:border-[#4F46E5]/40 transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5]"
              >
                Login to Portal
              </button>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-slate-500">
              <button
                type="button"
                onClick={() => onOpenAuth('login', 'STUDENT')}
                className="hover:text-[#4F46E5] transition-colors cursor-pointer"
              >
                Student Portal
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => onOpenAuth('login', 'FACULTY')}
                className="hover:text-[#4F46E5] transition-colors cursor-pointer"
              >
                Faculty Console
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => onOpenAuth('login', 'ADMIN')}
                className="hover:text-[#4F46E5] transition-colors cursor-pointer"
              >
                Administrator Desk
              </button>
            </div>
          </motion.div>

          {/* Right Side: Interactive SaaS Dashboard Preview Illustration */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08 }}
            className="lg:col-span-6"
          >
            <div className="attendease-glass relative flex h-full flex-col justify-between overflow-hidden rounded-3xl p-6 sm:p-7">
              <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-[#8B5CF6]/15 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-12 -left-10 h-44 w-44 rounded-full bg-[#14B8A6]/15 blur-3xl" />

              {/* Preview Window Top */}
              <div className="relative flex flex-wrap items-center justify-between gap-3 border-b border-indigo-100 pb-4">
                <div>
                  <p className="text-xs font-semibold text-[#8B5CF6]">
                    Semester 5 · Computer Science &amp; Engineering
                  </p>
                  <p className="mt-0.5 font-display text-lg font-bold text-[#312E81]">
                    Student Attendance Command View
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold text-[#4F46E5] tabular-nums">
                  {stats ? `${stats.totalStudents} Students · ${stats.totalSubjects} Courses` : 'Live Preview'}
                </span>
              </div>

              {/* Ring + Key Standing Summary */}
              <div className="relative mt-5 grid grid-cols-1 gap-5 sm:grid-cols-12 sm:items-center">
                <div className="flex items-center gap-4 rounded-2xl bg-gradient-to-br from-[#312E81] via-[#3730A3] to-[#4F46E5] p-5 text-white shadow-md sm:col-span-6">
                  <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
                    <svg className="h-24 w-24 -rotate-90" viewBox="0 0 96 96">
                      <circle
                        cx="48"
                        cy="48"
                        r={ringRadius}
                        stroke="rgba(255,255,255,0.18)"
                        strokeWidth="8"
                        fill="none"
                      />
                      <circle
                        cx="48"
                        cy="48"
                        r={ringRadius}
                        stroke="#14B8A6"
                        strokeWidth="8"
                        strokeLinecap="round"
                        fill="none"
                        strokeDasharray={ringCirc}
                        strokeDashoffset={ringOffset}
                        className="transition-all duration-700"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="font-mono text-lg font-bold tabular-nums">
                        {heroPct.toFixed(1)}%
                      </span>
                      <span className="text-[10px] text-indigo-200">Overall</span>
                    </div>
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-indigo-200">Semester Standing</p>
                    <p className="mt-1 font-display text-base font-bold">Eligible (75%+)</p>
                    <p className="mt-1 text-xs text-indigo-100/90">
                      Rule-based tracker active across all enrolled courses.
                    </p>
                  </div>
                </div>

                <div className="space-y-3 sm:col-span-6">
                  <div className="rounded-2xl border border-indigo-100 bg-white/90 p-3.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#312E81]">Recovery Planner</span>
                      <span className="font-mono font-bold text-[#4F46E5] tabular-nums">+11 classes</span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-600">
                      CS503 (61.9%) needs 11 consecutive sessions to reach 75% eligibility.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-teal-100 bg-teal-50/70 p-3.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#0F766E]">Safe Buffer Available</span>
                      <span className="font-mono font-bold text-[#0F766E] tabular-nums">4 skips</span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-600">
                      CS501 (90.9%) remains safely above the 75% institutional rule.
                    </p>
                  </div>
                </div>
              </div>

              {/* Mini Course Progress Bars */}
              <div className="relative mt-5 space-y-2.5 rounded-2xl border border-indigo-100/80 bg-[#EFF6FF]/70 p-4">
                {PREVIEW_SUBJECTS.slice(0, 3).map((item) => (
                  <div key={item.code} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="truncate font-semibold text-[#312E81]">
                        <span className="font-mono text-[#4F46E5]">{item.code}</span> · {item.name}
                      </span>
                      <span className="font-mono font-bold text-[#312E81] tabular-nums">
                        {item.pct.toFixed(1)}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-white">
                      <div
                        className={`h-full rounded-full ${
                          item.pct >= 85
                            ? 'bg-[#14B8A6]'
                            : item.pct >= 75
                            ? 'bg-[#F59E0B]'
                            : 'bg-[#DC5252]'
                        }`}
                        style={{ width: `${item.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </div>

        {/* Animated 4-Pillar Statistics Strip */}
        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {HERO_PILLARS.map((pillar, idx) => {
            const Icon = pillar.icon;
            return (
              <motion.div
                key={pillar.title}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: idx * 0.06 }}
                className="attendease-card rounded-2xl p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">{pillar.title}</span>
                  <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${pillar.tint}`}>
                    <Icon className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2.5 font-mono text-lg font-bold text-[#312E81] tabular-nums">
                  {pillar.metric}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{pillar.detail}</p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Interactive Student Dashboard Preview */}
      <section className="mx-auto max-w-7xl px-6 py-10">
        <div className="attendease-card rounded-3xl p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-4 border-b border-indigo-100 pb-6 lg:flex-row lg:items-center">
            <div>
              <p className="text-xs font-semibold text-[#8B5CF6]">Interactive Subject Filter Preview</p>
              <h2 className="mt-1 font-display text-2xl font-bold text-[#312E81]">
                Clarity at a Glance Before Every Lecture
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Sample Semester 5 Computer Science breakdown · Filter by threshold tier.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#EFF6FF] p-1 self-start">
              {(
                [
                  ['all', 'All Subjects'],
                  ['below75', 'Below 75%'],
                  ['75to84', '75–84%'],
                  ['85plus', '85% and Above'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPreviewFilter(key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    previewFilter === key
                      ? 'bg-[#4F46E5] text-white shadow-sm'
                      : 'text-[#312E81]/80 hover:text-[#312E81]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Summary column */}
            <div className="flex flex-col justify-between rounded-2xl bg-gradient-to-br from-[#312E81] via-[#3730A3] to-[#4F46E5] p-6 text-white shadow-md lg:col-span-4">
              <div>
                <p className="text-xs font-medium text-indigo-200">Overall Semester Standing</p>
                <div className="mt-4 flex items-baseline gap-3">
                  <span className="font-mono text-4xl font-bold tabular-nums">79.2%</span>
                  <span className="text-xs font-semibold text-amber-300">Warning (75–84%)</span>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-indigo-100/90">
                  80 attended out of 101 conducted lectures across 5 subjects. CS503 and CS505 are
                  currently below the 75% eligibility requirement.
                </p>
              </div>
              <div className="mt-6 border-t border-white/15 pt-4 text-xs text-indigo-100">
                <div className="flex items-center justify-between py-1">
                  <span>Recovery Target (CS503 → 75%)</span>
                  <span className="font-mono font-semibold tabular-nums">+11 classes</span>
                </div>
                <div className="flex items-center justify-between py-1">
                  <span>Safe Skips Available (CS501)</span>
                  <span className="font-mono font-semibold tabular-nums">4 classes</span>
                </div>
              </div>
            </div>

            {/* Subject bars column */}
            <div className="divide-y divide-indigo-50 lg:col-span-8">
              {filteredPreview.map((sub) => {
                const barColor =
                  sub.band === AttendanceStatus.SAFE
                    ? 'bg-[#14B8A6]'
                    : sub.band === AttendanceStatus.WARNING
                    ? 'bg-[#F59E0B]'
                    : 'bg-[#DC5252]';
                const statusText =
                  sub.band === AttendanceStatus.SAFE
                    ? 'Safe (85%+)'
                    : sub.band === AttendanceStatus.WARNING
                    ? 'Warning (75–84%)'
                    : 'Shortage (<75%)';
                const statusClass =
                  sub.band === AttendanceStatus.SAFE
                    ? 'text-teal-700'
                    : sub.band === AttendanceStatus.WARNING
                    ? 'text-amber-700'
                    : 'text-[#DC5252]';

                return (
                  <div
                    key={sub.code}
                    className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono font-semibold text-[#312E81]">{sub.code}</span>
                        <span aria-hidden="true">·</span>
                        <span className={`font-medium ${statusClass}`}>{statusText}</span>
                      </div>
                      <p className="mt-0.5 truncate text-sm font-semibold text-[#312E81]">
                        {sub.name}
                      </p>
                    </div>
                    <div className="flex items-center gap-4 sm:w-64">
                      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#EFF6FF]">
                        <div
                          className={`h-full rounded-full ${barColor}`}
                          style={{ width: `${Math.min(100, sub.pct)}%` }}
                        />
                      </div>
                      <div className="w-24 text-right font-mono text-xs tabular-nums">
                        <span className="font-semibold text-[#312E81]">{sub.pct.toFixed(1)}%</span>
                        <span className="ml-1.5 text-slate-500">
                          ({sub.attended}/{sub.conducted})
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Core Features Section (Asymmetric Bento Grid) */}
      <section id="features" className="mx-auto max-w-7xl px-6 py-14">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold text-[#4F46E5]">Platform Capabilities</p>
          <h2
            className="mt-2 font-display text-3xl font-bold tracking-tight text-[#312E81]"
            style={{ textWrap: 'balance' }}
          >
            Built for Student Transparency and Institutional Accuracy
          </h2>
          <p className="mt-3 text-base text-slate-600">
            Every calculation, leave policy, and faculty attendance update stays synchronized with
            role-isolated access for Students, Faculty, and Administrators.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-6">
          <div className="attendease-card rounded-2xl p-7 transition-transform duration-200 hover:-translate-y-0.5 md:col-span-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-semibold text-[#4F46E5]">01.</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#4F46E5]">
                <Calculator className="h-4 w-4" />
              </span>
            </div>
            <h3 className="mt-4 font-display text-xl font-bold text-[#312E81]">
              Smart Attendance Calculator &amp; Recovery Planner
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Compute exactly how many consecutive lectures you need to reach 75%, 80%, or 85%,
              how many classes you can safely miss, and simulate upcoming attendance changes before
              skipping a session.
            </p>
          </div>

          <div className="attendease-card rounded-2xl p-7 transition-transform duration-200 hover:-translate-y-0.5 md:col-span-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-semibold text-[#8B5CF6]">02.</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EDE9FE] text-[#8B5CF6]">
                <TrendingUp className="h-4 w-4" />
              </span>
            </div>
            <h3 className="mt-4 font-display text-xl font-bold text-[#312E81]">
              Rule-Based Risk Predictor
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Uses transparent mathematical thresholds to flag courses approaching or below 75%
              and forecast impact across upcoming sessions.
            </p>
          </div>

          <div className="attendease-card rounded-2xl p-7 transition-transform duration-200 hover:-translate-y-0.5 md:col-span-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-semibold text-[#4F46E5]">03.</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#4F46E5]">
                <BookOpen className="h-4 w-4" />
              </span>
            </div>
            <h3 className="mt-4 font-display text-xl font-bold text-[#312E81]">
              Subject-Wise Tracking
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Monitor attended, absent, late, and approved leave sessions per course with threshold
              tiers, date, and month filters.
            </p>
          </div>

          <div className="attendease-card rounded-2xl p-7 transition-transform duration-200 hover:-translate-y-0.5 md:col-span-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-semibold text-[#14B8A6]">04.</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-[#14B8A6]">
                <Calendar className="h-4 w-4" />
              </span>
            </div>
            <h3 className="mt-4 font-display text-xl font-bold text-[#312E81]">
              Interactive Calendar
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Inspect day-by-day attendance logs across Teal (Present), Red (Absent), Amber
              (Late), and Blue (Approved Leave) indicators.
            </p>
          </div>

          <div className="attendease-card rounded-2xl p-7 transition-transform duration-200 hover:-translate-y-0.5 md:col-span-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-semibold text-[#8B5CF6]">05.</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EDE9FE] text-[#8B5CF6]">
                <FileText className="h-4 w-4" />
              </span>
            </div>
            <h3 className="mt-4 font-display text-xl font-bold text-[#312E81]">
              Leave &amp; Policy Engine
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Submit leave requests with supporting documents and track approvals. Approved leave
              never inflates attended class counts.
            </p>
          </div>

          <div className="attendease-card rounded-2xl p-7 transition-transform duration-200 hover:-translate-y-0.5 md:col-span-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-semibold text-[#312E81]">06.</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#312E81]">
                <ClipboardCheck className="h-4 w-4" />
              </span>
            </div>
            <h3 className="mt-4 font-display text-xl font-bold text-[#312E81]">
              Faculty Marking, Low-Attendance Alerts &amp; Student Search
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Faculty mark daily attendance, highlight students below 75%, search any student by
              name or USN, view daily summaries, and review leave applications.
            </p>
          </div>

          <div className="attendease-card rounded-2xl p-7 transition-transform duration-200 hover:-translate-y-0.5 md:col-span-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-semibold text-[#312E81]">07.</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EDE9FE] text-[#8B5CF6]">
                <BarChart3 className="h-4 w-4" />
              </span>
            </div>
            <h3 className="mt-4 font-display text-xl font-bold text-[#312E81]">
              Admin Analytics, Curriculum Control &amp; PDF/CSV Exports
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Administrators manage departments, semesters, faculty assignments, and export daily,
              monthly, and subject-wise compliance reports in PDF and CSV formats.
            </p>
          </div>
        </div>
      </section>

      {/* About Section: Objectives, Advantages & Technologies */}
      <section id="about" className="mx-auto max-w-7xl px-6 py-14">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-stretch">
          <div className="lg:col-span-5">
            <div className="h-72 sm:h-80 lg:h-full overflow-hidden rounded-3xl border border-indigo-100 bg-[#EFF6FF] shadow-md">
              {!aboutImgError ? (
                <img
                  src="/src/assets/images/about_academic_center_1796393024217.jpg"
                  alt="University academic center and study hall"
                  referrerPolicy="no-referrer"
                  onError={() => setAboutImgError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#312E81] to-[#4F46E5] text-white">
                  <ShieldCheck className="h-12 w-12 text-indigo-200" />
                </div>
              )}
            </div>
          </div>

          <div className="attendease-card flex flex-col justify-center rounded-3xl p-8 lg:col-span-7">
            <p className="text-xs font-semibold text-[#8B5CF6]">About AttendEase</p>
            <h2
              className="mt-2 font-display text-3xl font-bold tracking-tight text-[#312E81]"
              style={{ textWrap: 'balance' }}
            >
              Designed Around Real College Attendance Policies
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-600">
              Traditional portals show static end-of-month totals when it is already too late to
              recover. AttendEase brings students, faculty, and academic administrators onto a
              single transparent ledger with clear eligibility rules and recovery planning.
            </p>

            <div className="mt-6 grid grid-cols-1 gap-4 border-t border-indigo-100 pt-6 sm:grid-cols-2">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#14B8A6]" />
                <div>
                  <p className="text-sm font-semibold text-[#312E81]">Project Objectives</p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Provide real-time subject visibility, early shortage detection, and accurate
                    recovery calculations across semesters.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#4F46E5]" />
                <div>
                  <p className="text-sm font-semibold text-[#312E81]">Main Advantages</p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Zero hidden formulas: approved leaves are documented cleanly without artificially
                    inflating attended counts.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 border-t border-indigo-100 pt-5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#312E81]">
                <Layers className="h-4 w-4 text-[#8B5CF6]" />
                <span>Technologies Used</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                {TECH_STACK.join(' · ')}
              </p>
            </div>

            <div className="mt-7">
              <button
                type="button"
                onClick={() => onOpenAuth('login', 'STUDENT')}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#8B5CF6] px-6 py-2.5 text-sm font-semibold text-white shadow-sm shadow-[#4F46E5]/25 hover:brightness-105 transition-all cursor-pointer"
              >
                Access Your Portal
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="mx-auto max-w-7xl px-6 pb-16 pt-6">
        <div className="attendease-card grid grid-cols-1 gap-8 rounded-3xl p-8 lg:grid-cols-12">
          <div className="flex flex-col justify-between lg:col-span-5">
            <div>
              <p className="text-xs font-semibold text-[#4F46E5]">Contact &amp; Academic Desk</p>
              <h2 className="mt-2 font-display text-2xl font-bold text-[#312E81]">
                Need Help With Your Attendance Portal?
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                Reach out to the Academic Records &amp; Portal Support team for course enrollment
                updates, faculty onboarding, or departmental setup.
              </p>

              <div className="mt-6 space-y-4 text-sm text-slate-700">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#4F46E5]">
                    <Mail className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs text-slate-500">Email Support</p>
                    <p className="font-mono text-xs font-semibold text-[#312E81]">
                      support@attendease.edu
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EDE9FE] text-[#8B5CF6]">
                    <Phone className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs text-slate-500">Academic Office Hours</p>
                    <p className="text-xs font-semibold text-[#312E81]">
                      Mon – Fri, 9:00 AM – 5:00 PM IST
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-[#14B8A6]">
                    <MapPin className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs text-slate-500">Campus Location</p>
                    <p className="text-xs font-semibold text-[#312E81]">
                      Academic Block A, Registrar &amp; Attendance Cell
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <form
            onSubmit={handleContactSubmit}
            className="space-y-4 rounded-2xl border border-indigo-100 bg-[#EFF6FF]/50 p-6 lg:col-span-7"
          >
            <h3 className="font-display text-base font-bold text-[#312E81]">Send an Inquiry</h3>

            {contactSubmitted && (
              <div className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 p-3 text-xs font-medium text-[#0F766E]">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#14B8A6]" />
                <span>
                  Thank you! Your inquiry has been logged for the AttendEase Academic Support Desk.
                </span>
              </div>
            )}

            {contactError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-[#DC5252]">
                {contactError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-[#312E81]">Full Name</label>
                <input
                  type="text"
                  required
                  value={contactName}
                  onChange={(e) => {
                    setContactName(e.target.value);
                    setContactSubmitted(false);
                  }}
                  placeholder="Your name"
                  className="mt-1.5 w-full rounded-xl border border-indigo-200 bg-white px-3.5 py-2 text-sm focus:border-[#4F46E5] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#312E81]">Email Address</label>
                <input
                  type="email"
                  required
                  value={contactEmail}
                  onChange={(e) => {
                    setContactEmail(e.target.value);
                    setContactSubmitted(false);
                  }}
                  placeholder="you@college.edu"
                  className="mt-1.5 w-full rounded-xl border border-indigo-200 bg-white px-3.5 py-2 text-sm focus:border-[#4F46E5] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#312E81]">Role</label>
                <select
                  value={contactRole}
                  onChange={(e) => setContactRole(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-indigo-200 bg-white px-3.5 py-2 text-sm focus:border-[#4F46E5] focus:outline-none"
                >
                  <option value="Student">Student</option>
                  <option value="Faculty">Faculty</option>
                  <option value="Administrator">Administrator</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#312E81]">Message</label>
              <textarea
                required
                rows={3}
                value={contactMsg}
                onChange={(e) => {
                  setContactMsg(e.target.value);
                  setContactSubmitted(false);
                }}
                placeholder="How can our academic portal team assist you?"
                className="mt-1.5 w-full rounded-xl border border-indigo-200 bg-white px-3.5 py-2 text-sm focus:border-[#4F46E5] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={contactSubmitting}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#8B5CF6] px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:brightness-105 disabled:opacity-60 transition-all cursor-pointer whitespace-nowrap"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{contactSubmitting ? 'Sending...' : 'Send Message'}</span>
            </button>
          </form>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-indigo-100 bg-white/90">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-6 py-8 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-[#312E81]">
            <GraduationCap className="h-4 w-4 text-[#4F46E5]" />
            <span>AttendEase</span>
            <span className="text-slate-400 font-normal">·</span>
            <span className="text-xs font-normal text-slate-500">
              Smart Student Attendance Management System
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-slate-500">
            <a href="#home" className="hover:text-[#4F46E5]">
              Home
            </a>
            <a href="#features" className="hover:text-[#4F46E5]">
              Features
            </a>
            <a href="#about" className="hover:text-[#4F46E5]">
              About
            </a>
            <a href="#contact" className="hover:text-[#4F46E5]">
              Contact
            </a>
            <button
              type="button"
              onClick={() => onOpenAuth('login', 'STUDENT')}
              className="hover:text-[#4F46E5] cursor-pointer"
            >
              Student Login
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('login', 'FACULTY')}
              className="hover:text-[#4F46E5] cursor-pointer"
            >
              Faculty Login
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('login', 'ADMIN')}
              className="hover:text-[#4F46E5] cursor-pointer"
            >
              Admin Login
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
