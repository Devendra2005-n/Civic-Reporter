import { CheckCircle2, AlertTriangle, Loader2, ShieldCheck, XCircle } from 'lucide-react';

const CHECK_LABELS = [
  { key: 'isNotDuplicate', label: 'No Duplicate' },
  { key: 'isAuthenticPhoto', label: 'Authentic Photo' },
  { key: 'isRelevantScene', label: 'Matching Scene' },
  { key: 'isIssueResolved', label: 'Issue Resolved' },
];

const ResolutionVerificationBanner = ({ verifying, result }) => {
  if (verifying) {
    return (
      <div className="p-3.5 rounded-xl bg-[#F0F9FF] border border-[#BAE6FD] flex items-center gap-3 text-xs text-[#0369A1]">
        <Loader2 className="w-4 h-4 animate-spin shrink-0 text-[#0284C7]" />
        <div>
          <p className="font-bold">Verifying Resolution Evidence...</p>
          <p className="text-[11px] opacity-85">
            Checking repair completion, AI-generated/screenshot artifacts, duplicates, and scene match.
          </p>
        </div>
      </div>
    );
  }

  if (!result) return null;

  const isVerified = Boolean(result.verified);
  const checks = result.checks || {};

  return (
    <div
      className={`p-3.5 rounded-xl border text-xs space-y-2.5 ${
        isVerified
          ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
          : 'bg-[#FFF1F2] border-[#FECDD3] text-[#9F1239]'
      }`}
    >
      <div className="flex items-start gap-2.5">
        {isVerified ? (
          <ShieldCheck className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
        ) : (
          <AlertTriangle className="w-4 h-4 text-[#E11D48] shrink-0 mt-0.5" />
        )}
        <div className="min-w-0">
          <p className="font-bold">
            {isVerified ? 'Evidence Verified' : `Rejected: ${(result.verdict || 'INVALID_EVIDENCE').replace(/_/g, ' ')}`}
          </p>
          <p className="text-[11px] leading-relaxed mt-0.5">
            {result.reason || result.summary}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 pt-1">
        {CHECK_LABELS.map(({ key, label }) => {
          const passed = checks[key] !== false;
          return (
            <span
              key={key}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                passed
                  ? 'bg-white/80 text-[#15803D] border-[#BBF7D0]'
                  : 'bg-white text-[#E11D48] border-[#FECDD3]'
              }`}
            >
              {passed ? (
                <CheckCircle2 className="w-3 h-3" />
              ) : (
                <XCircle className="w-3 h-3" />
              )}
              <span>{label}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
};

export default ResolutionVerificationBanner;
