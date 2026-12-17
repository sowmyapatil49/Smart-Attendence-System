import React, { useState } from 'react';
import { Bell, Check, CheckCheck } from 'lucide-react';
import { NotificationItem } from '../../types/attendease';

interface NotificationsViewProps {
  notifications: NotificationItem[];
  onMarkRead: (id: number) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
  searchQuery: string;
}

const CATEGORY_LABELS: Record<string, string> = {
  ALL: 'All Alerts',
  LOW_ATTENDANCE: 'Below 75%',
  SUBJECT_WARNING: 'Subject Warnings',
  LEAVE_UPDATE: 'Leave Updates',
  ATTENDANCE_MARKED: 'Attendance Logs',
  FACULTY_ANNOUNCEMENT: 'Faculty Notices',
  ACADEMIC_REMINDER: 'Academic Reminders',
};

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  notifications,
  onMarkRead,
  onMarkAllRead,
  searchQuery,
}) => {
  const [filter, setFilter] = useState<string>('ALL');

  const q = searchQuery.trim().toLowerCase();
  const filtered = notifications.filter((n) => {
    if (filter !== 'ALL' && n.category !== filter) return false;
    if (q && !n.title.toLowerCase().includes(q) && !n.message.toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#312E81]">
            Notification Center
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Attendance threshold warnings, leave updates, faculty announcements, and academic
            reminders.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={onMarkAllRead}
            className="inline-flex items-center gap-2 rounded-full bg-[#4F46E5] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#4338CA] transition-colors cursor-pointer self-start"
          >
            <CheckCheck className="h-4 w-4" />
            <span>Mark All Read ({unreadCount})</span>
          </button>
        )}
      </div>

      <div className="attendease-card flex flex-wrap gap-1.5 rounded-2xl p-2">
        {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filter === key
                ? 'bg-[#4F46E5] text-white'
                : 'text-slate-600 hover:bg-[#EFF6FF] hover:text-[#312E81]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="attendease-card divide-y divide-slate-100 rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No notifications match the selected category or search filter.
          </div>
        ) : (
          filtered.map((n) => (
            <div
              key={n.id}
              className={`flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-start ${
                n.isRead ? 'bg-white' : 'bg-[#EFF6FF]/45'
              }`}
            >
              <div className="flex items-start gap-3.5">
                <span
                  className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    n.category === 'LOW_ATTENDANCE'
                      ? 'bg-rose-50 text-[#DC5252]'
                      : n.category === 'SUBJECT_WARNING'
                      ? 'bg-amber-50 text-[#F59E0B]'
                      : n.category === 'LEAVE_UPDATE'
                      ? 'bg-[#EFF6FF] text-[#4F46E5]'
                      : 'bg-[#EDE9FE] text-[#8B5CF6]'
                  }`}
                >
                  <Bell className="h-4 w-4" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-[#312E81]">
                      {CATEGORY_LABELS[n.category] || n.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">
                      {new Date(n.createdAt).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </span>
                    {!n.isRead && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#4F46E5]">Unread</span>
                      </>
                    )}
                  </div>
                  <h3 className="mt-1 text-sm font-bold text-[#312E81]">{n.title}</h3>
                  <p className="mt-1 text-sm text-slate-600">{n.message}</p>
                </div>
              </div>

              {!n.isRead && (
                <button
                  type="button"
                  onClick={() => onMarkRead(n.id)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#312E81] hover:bg-[#EFF6FF] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5 text-[#14B8A6]" />
                  <span>Mark Read</span>
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
