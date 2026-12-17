import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, FileText, Info, Loader2, Upload } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { LeaveItem, SubjectSummary } from '../../types/attendease';
import { apiRequest } from '../../utils/api';

interface LeaveManagementViewProps {
  subjects: SubjectSummary[];
  onLeaveSubmitted: () => void;
}

export const LeaveManagementView: React.FC<LeaveManagementViewProps> = ({
  subjects,
  onLeaveSubmitted,
}) => {
  const { token } = useAuth();
  const [leaves, setLeaves] = useState<LeaveItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [subjectId, setSubjectId] = useState<string>('');
  const [startDate, setStartDate] = useState('2026-12-08');
  const [endDate, setEndDate] = useState('2026-12-08');
  const [leaveType, setLeaveType] = useState('MEDICAL');
  const [reason, setReason] = useState('');
  const [documentName, setDocumentName] = useState<string | null>(null);
  const [documentData, setDocumentData] = useState<string | null>(null);

  const loadLeaves = () => {
    if (!token) return;
    setLoading(true);
    apiRequest<{ leaves: LeaveItem[] }>('/api/student/leaves', { token })
      .then((res) => setLeaves(res.leaves))
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Unable to load leave history.');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadLeaves();
  }, [token]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) {
      setDocumentName(null);
      setDocumentData(null);
      return;
    }
    if (file.size > 1_000_000) {
      setError('Supporting document must be smaller than 1 MB.');
      e.target.value = '';
      return;
    }
    if (!['application/pdf', 'image/png', 'image/jpeg'].includes(file.type)) {
      setError('Only PDF, PNG, or JPG files are accepted.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDocumentName(file.name);
        setDocumentData(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError(null);
    setSuccessMsg(null);

    if (endDate < startDate) {
      setError('End date must be on or after the start date.');
      return;
    }
    if (reason.trim().length < 10) {
      setError('Please enter a detailed reason (at least 10 characters).');
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest('/api/student/leaves', {
        method: 'POST',
        token,
        body: {
          subjectId: subjectId ? Number(subjectId) : null,
          startDate,
          endDate,
          leaveType,
          reason: reason.trim(),
          documentName,
          documentData,
        },
      });
      setReason('');
      setDocumentName(null);
      setDocumentData(null);
      setSuccessMsg('Leave application submitted for faculty review.');
      loadLeaves();
      onLeaveSubmitted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit leave request.');
    } finally {
      setSubmitting(false);
    }
  };

  const badgeClass = (st: LeaveItem['status']) => {
    if (st === 'APPROVED') return 'border-teal-200 bg-teal-50 text-[#0F766E]';
    if (st === 'REJECTED') return 'border-rose-200 bg-rose-50 text-[#DC5252]';
    return 'border-amber-200 bg-amber-50 text-amber-700';
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#312E81]">Leave Management</h1>
        <p className="mt-1 text-sm text-slate-600">
          Submit medical, academic, or personal leave requests and track approval status.
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-[#4F46E5]/20 bg-[#EFF6FF]/70 p-4 text-xs text-[#312E81]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#4F46E5]" />
        <p className="leading-relaxed">
          <strong>College Attendance Policy:</strong> Approved leave is officially documented on
          your calendar for academic records, but{' '}
          <strong>approved leave does not automatically count as attended classes</strong> toward
          your minimum 75% attendance requirement.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="attendease-card rounded-2xl p-6 lg:col-span-5 space-y-4 self-start"
        >
          <h2 className="font-display text-base font-bold text-[#312E81]">
            Apply for Leave
          </h2>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-[#DC5252]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-teal-200 bg-teal-50 p-3 text-xs text-[#0F766E]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#312E81]">
              Scope / Subject
            </label>
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#312E81] focus:border-[#4F46E5] focus:outline-none"
            >
              <option value="">All Subjects (Full-Day Leave)</option>
              {subjects.map((s) => (
                <option key={s.subjectId} value={String(s.subjectId)}>
                  {s.code} — {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#312E81]">Start Date</label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#4F46E5] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#312E81]">End Date</label>
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#4F46E5] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#312E81]">Leave Category</label>
            <select
              value={leaveType}
              onChange={(e) => setLeaveType(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#312E81] focus:border-[#4F46E5] focus:outline-none"
            >
              <option value="MEDICAL">Medical Leave</option>
              <option value="ACADEMIC">Academic / Duty Leave</option>
              <option value="PERSONAL">Personal Leave</option>
              <option value="EMERGENCY">Family Emergency</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#312E81]">Reason</label>
            <textarea
              required
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain the reason for your absence clearly..."
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/15"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#312E81]">
              Supporting Document (Optional · PDF/PNG/JPG, max 1MB)
            </label>
            <label className="mt-1.5 flex cursor-pointer items-center justify-between rounded-xl border border-dashed border-[#4F46E5]/35 bg-[#EFF6FF]/65 px-4 py-3 text-xs text-[#312E81] hover:bg-[#EFF6FF] transition-colors">
              <span className="truncate">
                {documentName ? documentName : 'Click to attach medical note or letter'}
              </span>
              <Upload className="h-4 w-4 shrink-0 text-[#4F46E5]" />
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#4F46E5] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#4338CA] disabled:opacity-60 transition-all cursor-pointer"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{submitting ? 'Submitting Request...' : 'Submit Leave Request'}</span>
          </button>
        </form>

        <div className="attendease-card rounded-2xl lg:col-span-7 overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <h2 className="font-display text-base font-bold text-[#312E81]">
              Leave Application History
            </h2>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {leaves.length} applications
            </span>
          </div>

          {loading ? (
            <p className="p-6 text-xs text-slate-500">Loading leave history...</p>
          ) : leaves.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">
              You have not submitted any leave requests yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {leaves.map((l) => (
                <div key={l.id} className="p-5 hover:bg-[#EFF6FF]/60 transition-colors">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-[#312E81]">{l.leaveType}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {l.startDate} to {l.endDate}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{l.subjectCode ? l.subjectCode : 'Full Day'}</span>
                    </div>
                    <span
                      className={`rounded-full border px-3 py-0.5 text-[11px] font-bold ${badgeClass(
                        l.status
                      )}`}
                    >
                      {l.status}
                    </span>
                  </div>

                  <p className="mt-2 text-sm text-[#312E81]">{l.reason}</p>

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    {l.documentName ? (
                      <span className="inline-flex items-center gap-1.5 text-[#4F46E5] font-medium">
                        <FileText className="h-3.5 w-3.5" />
                        {l.documentName}
                      </span>
                    ) : (
                      <span>No attachment</span>
                    )}
                    {l.reviewNote && (
                      <span className="text-slate-600">Reviewer note: {l.reviewNote}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
