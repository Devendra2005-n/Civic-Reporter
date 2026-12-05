import { useState, useEffect } from 'react';
import { Clock, AlertTriangle, CheckCircle2, Timer } from 'lucide-react';
import {
  normalizeComplaintSeverity,
  normalizeComplaintStatus,
  resolveComplaintTimeline,
} from '../utils/complaintConstants';

const formatDuration = (ms) => {
  const absMs = Math.max(0, Math.abs(ms));
  const totalMinutes = Math.floor(absMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${Math.max(1, minutes)}m`;
};

const TimeboundTimeline = ({ complaint, compact = false }) => {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  if (!complaint) return null;

  const normStatus = normalizeComplaintStatus(complaint.status);
  const normSeverity = normalizeComplaintSeverity(complaint.severity);
  const { hours, label, shortLabel, createdAtMs, deadlineMs } = resolveComplaintTimeline(complaint);

  const isResolved = normStatus === 'Resolved';
  const isRejected = normStatus === 'Rejected';

  const resolvedMs = complaint.resolvedAt ? new Date(complaint.resolvedAt).getTime() : nowMs;
  const totalMs = Math.max(1, deadlineMs - createdAtMs);
  const elapsedMs = Math.max(0, (isResolved ? resolvedMs : nowMs) - createdAtMs);
  const remainingMs = deadlineMs - nowMs;
  const progressPct = isResolved ? 100 : Math.min(100, Math.max(4, Math.round((elapsedMs / totalMs) * 100)));

  const isOverdue = !isResolved && !isRejected && remainingMs <= 0;
  const isDueSoon = !isResolved && !isRejected && !isOverdue && progressPct >= 75;
  const resolvedOnTime = isResolved && resolvedMs <= deadlineMs;

  const tone = isRejected
    ? {
        bg: 'bg-slate-50',
        border: 'border-slate-200',
        text: 'text-slate-600',
        badge: 'bg-slate-100 text-slate-700 border-slate-200',
        bar: 'bg-slate-400',
        statusText: 'Closed (Rejected)',
      }
    : isResolved
      ? resolvedOnTime
        ? {
            bg: 'bg-emerald-50/70',
            border: 'border-emerald-200',
            text: 'text-emerald-700',
            badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
            bar: 'bg-emerald-500',
            statusText: `Resolved in ${formatDuration(resolvedMs - createdAtMs)} (On Time)`,
          }
        : {
            bg: 'bg-amber-50/70',
            border: 'border-amber-200',
            text: 'text-amber-700',
            badge: 'bg-amber-100 text-amber-800 border-amber-200',
            bar: 'bg-amber-500',
            statusText: `Resolved (+${formatDuration(resolvedMs - deadlineMs)} past SLA)`,
          }
      : isOverdue
        ? {
            bg: 'bg-rose-50/80',
            border: 'border-rose-200',
            text: 'text-rose-700',
            badge: 'bg-rose-100 text-rose-800 border-rose-200',
            bar: 'bg-rose-500',
            statusText: `Overdue by ${formatDuration(remainingMs)}`,
          }
        : isDueSoon
          ? {
              bg: 'bg-amber-50/80',
              border: 'border-amber-200',
              text: 'text-amber-700',
              badge: 'bg-amber-100 text-amber-800 border-amber-200',
              bar: 'bg-amber-500',
              statusText: `${formatDuration(remainingMs)} left`,
            }
          : {
              bg: 'bg-[#F0F9FF]/80',
              border: 'border-[#BAE6FD]',
              text: 'text-[#0369A1]',
              badge: 'bg-white text-[#0284C7] border-[#BAE6FD]',
              bar: 'bg-[#0284C7]',
              statusText: `${formatDuration(remainingMs)} left`,
            };

  const deadlineFormatted = new Date(deadlineMs).toLocaleString('en-IN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  if (compact) {
    return (
      <div
        className={`rounded-xl border px-2.5 py-2 ${tone.bg} ${tone.border} space-y-1.5`}
        title={`Timebound SLA (${normSeverity} Severity · ${hours}h): ${label} · Target: ${deadlineFormatted}`}
      >
        <div className="flex items-center justify-between gap-2 text-[10px] font-bold">
          <span className={`inline-flex items-center gap-1 ${tone.text} truncate`}>
            <Timer className="w-3 h-3 shrink-0" />
            <span>SLA: {shortLabel}</span>
          </span>
          <span className={`px-1.5 py-0.5 rounded-full border text-[9px] font-bold shrink-0 ${tone.badge}`}>
            {tone.statusText}
          </span>
        </div>

        <div className="w-full h-1.5 bg-white/80 rounded-full overflow-hidden border border-black/5">
          <div
            className={`h-full rounded-full transition-all duration-500 ${tone.bar}`}
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="flex items-center justify-between text-[9px] text-[#64748B] font-medium">
          <span>{normSeverity} Priority</span>
          <span>Target: {deadlineFormatted}</span>
        </div>
      </div>
    );
  }

  return (
    <div className={`rounded-xl border p-3.5 ${tone.bg} ${tone.border} space-y-2.5`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-white border border-black/10 flex items-center justify-center shrink-0">
            {isResolved ? (
              <CheckCircle2 className={`w-4 h-4 ${tone.text}`} />
            ) : isOverdue ? (
              <AlertTriangle className={`w-4 h-4 ${tone.text}`} />
            ) : (
              <Clock className={`w-4 h-4 ${tone.text}`} />
            )}
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">
              Timebound SLA Timeline ({normSeverity} Severity)
            </p>
            <p className="text-xs font-bold text-[#0F172A]">{label}</p>
          </div>
        </div>

        <span className={`px-2.5 py-1 rounded-full border text-[11px] font-bold ${tone.badge}`}>
          {tone.statusText}
        </span>
      </div>

      <div className="w-full h-2 bg-white rounded-full overflow-hidden border border-black/5">
        <div
          className={`h-full rounded-full transition-all duration-500 ${tone.bar}`}
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#475569]">
        <span>
          Filed:{' '}
          <strong className="text-[#0F172A]">
            {new Date(createdAtMs).toLocaleString('en-IN', {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </strong>
        </span>
        <span>
          Target Deadline:{' '}
          <strong className="text-[#0F172A]">{deadlineFormatted}</strong>
        </span>
      </div>
    </div>
  );
};

export default TimeboundTimeline;
