import { CheckCircle2, Clock, AlertTriangle, XCircle } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { normalizeComplaintStatus } from '../utils/complaintConstants';

const steps = [
  { key: 'Pending', labelKey: 'track_submitted', defaultLabel: 'Submitted', icon: AlertTriangle, activeColor: 'text-[#0284C7]', activeBg: 'bg-[#EFF6FF]', activeBorder: 'border-[#BAE6FD]' },
  { key: 'In Progress', labelKey: 'track_progress', defaultLabel: 'In Progress', icon: Clock, activeColor: 'text-[#D97706]', activeBg: 'bg-[#FFFBEB]', activeBorder: 'border-[#FDE68A]' },
  { key: 'Resolved', labelKey: 'track_resolved', defaultLabel: 'Resolved', icon: CheckCircle2, activeColor: 'text-[#16A34A]', activeBg: 'bg-[#F0FDF4]', activeBorder: 'border-[#BBF7D0]' },
];

const statusIndex = { 'Pending': 0, 'Approved': 0, 'Assigned': 1, 'In Progress': 1, 'Resolved': 2, 'Rejected': 0 };

const StatusTracker = ({ status = 'Pending', compact = false, size = 'md' }) => {
  const { t } = useLanguage();
  const normalizedStatus = normalizeComplaintStatus(status);
  const currentIdx = statusIndex[normalizedStatus] ?? 0;
  const isSmall = size === 'sm';

  if (!compact && normalizedStatus === 'Rejected') {
    return (
      <div className={`flex items-center gap-2.5 ${isSmall ? 'p-2' : 'p-3'} rounded-xl bg-[#FFF1F2] border border-[#FECDD3] text-[#BE123C]`}>
        <div className={`${isSmall ? 'w-6 h-6' : 'w-8 h-8'} rounded-full bg-white border border-[#FECDD3] flex items-center justify-center shrink-0`}>
          <XCircle className={`${isSmall ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-[#E11D48]`} />
        </div>
        <div>
          <p className={`${isSmall ? 'text-[11px]' : 'text-xs'} font-bold`}>Complaint Rejected</p>
          {!isSmall && (
            <p className="text-[11px] text-[#9F1239]">This report was rejected during administrative moderation.</p>
          )}
        </div>
      </div>
    );
  }

  if (compact) {
    return (
      <div className="flex items-center space-x-1.5" title={`Status: ${status}`}>
        {steps.map((step, idx) => {
          const isActive = idx <= currentIdx;
          const isCurrent = idx === currentIdx;
          return (
            <div key={step.key} className="flex items-center">
              <div
                className={`w-2.5 h-2.5 rounded-full transition-all ${
                  isCurrent
                    ? `${idx === 2 ? 'bg-[#16A34A]' : idx === 1 ? 'bg-[#D97706]' : 'bg-[#0284C7]'} ring-2 ring-white ring-offset-1`
                    : isActive
                    ? 'bg-[#94A3B8]'
                    : 'bg-[#E2E8F0]'
                }`}
              />
              {idx < steps.length - 1 && (
                <div
                  className={`w-3.5 h-0.5 mx-0.5 ${
                    idx < currentIdx ? 'bg-[#94A3B8]' : 'bg-[#E2E8F0]'
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className={`flex items-center justify-between w-full ${isSmall ? 'py-0.5' : 'py-1'}`}>
      {steps.map((step, idx) => {
        const Icon = step.icon;
        const isActive = idx <= currentIdx;
        const isCurrent = idx === currentIdx;
        
        return (
          <div key={step.key} className="flex items-center flex-1 last:flex-none">
            <div className="flex flex-col items-center">
              <div
                className={`${isSmall ? 'w-7 h-7' : 'w-9 h-9'} rounded-full flex items-center justify-center transition-all ${
                  isCurrent
                    ? `${step.activeBg} border-2 ${step.activeBorder} shadow-xs`
                    : isActive
                    ? 'bg-[#F8FAFC] border border-[#CBD5E1]'
                    : 'bg-[#F8FAFC] border border-[#E2E8F0]'
                }`}
              >
                <Icon
                  className={`${isSmall ? 'w-3.5 h-3.5' : 'w-4 h-4'} ${
                    isCurrent ? step.activeColor : isActive ? 'text-[#475569]' : 'text-[#94A3B8]'
                  }`}
                />
              </div>
              <span
                className={`${isSmall ? 'text-[10px] mt-1' : 'text-xs mt-1.5'} font-medium whitespace-nowrap ${
                  isCurrent ? 'text-[#0F172A] font-semibold' : isActive ? 'text-[#475569]' : 'text-[#94A3B8]'
                }`}
              >
                {idx === 0 && normalizedStatus === 'Approved'
                  ? 'Approved'
                  : t(step.labelKey, step.defaultLabel)}
              </span>
            </div>
            {idx < steps.length - 1 && (
              <div
                className={`flex-1 h-0.5 ${isSmall ? 'mx-1.5 -mt-4' : 'mx-2'} rounded-full transition-all ${
                  idx < currentIdx ? 'bg-[#0284C7]' : 'bg-[#E2E8F0]'
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
};

export default StatusTracker;
