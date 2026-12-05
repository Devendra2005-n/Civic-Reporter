import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  HardHat,
  LogOut,
  RefreshCw,
  Search,
  MapPin,
  Clock,
  CheckCircle2,
  ShieldCheck,
  AlertTriangle,
  Camera,
  Upload,
  Copy,
  Check,
  Eye,
  X,
  LayoutGrid,
  List as ListIcon,
  User,
  ExternalLink,
  Wrench,
  Sparkles,
} from 'lucide-react';
import toast from 'react-hot-toast';
import StatusTracker from '../../components/StatusTracker';
import TimeboundTimeline from '../../components/TimeboundTimeline';
import ResolutionVerificationBanner from '../../components/ResolutionVerificationBanner';
import {
  clearWorkerSession,
  getStoredWorker,
  getWorkerComplaints,
  getWorkerProfile,
  hasWorkerToken,
  updateWorkerComplaintStatus,
  verifyWorkerResolutionEvidence,
} from '../../services/workerApi';
import {
  normalizeComplaintSeverity,
  normalizeComplaintStatus,
} from '../../utils/complaintConstants';
import { getDepartment, getDepartmentMeta } from '../../utils/departments';
import { formatComplaintId, matchesComplaintSearch } from '../../utils/formatters';
import { copyToClipboard } from '../../utils/clipboard';
import {
  broadcastLocalComplaintUpdate,
  mergeComplaintInList,
  useComplaintLiveSync,
} from '../../hooks/useComplaintLiveSync';

const WORKER_STATUSES = [
  'Pending',
  'Approved',
  'Assigned',
  'In Progress',
  'Resolved',
  'Rejected',
];

const STATUS_BADGE_MAP = {
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Assigned: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'In Progress': 'bg-sky-50 text-sky-700 border-sky-200',
  Resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
};

const SEVERITY_BADGE_MAP = {
  High: 'bg-rose-50 text-rose-700 border-rose-200',
  Medium: 'bg-amber-50 text-amber-700 border-amber-200',
  Low: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

const WorkerDashboard = () => {
  const navigate = useNavigate();

  const [worker, setWorker] = useState(() => getStoredWorker());
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('All');
  const [filterSeverity, setFilterSeverity] = useState('All');
  const [viewMode, setViewMode] = useState('cards');
  const [copiedId, setCopiedId] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);

  // Resolution Evidence Modal State
  const [evidenceModalComplaint, setEvidenceModalComplaint] = useState(null);
  const [targetModalStatus, setTargetModalStatus] = useState('Resolved');
  const [evidencePreviewUrl, setEvidencePreviewUrl] = useState('');
  const [verifyingEvidence, setVerifyingEvidence] = useState(false);
  const [evidenceResult, setEvidenceResult] = useState(null);
  const [workerRemarks, setWorkerRemarks] = useState('');
  const [savingEvidence, setSavingEvidence] = useState(false);

  // Complaint Inspector Modal State
  const [inspectedComplaint, setInspectedComplaint] = useState(null);

  const fetchDashboardData = useCallback(
    async ({ silent = false } = {}) => {
      if (!hasWorkerToken()) {
        navigate('/login', { replace: true });
        return;
      }
      if (!silent) setLoading(true);
      else setRefreshing(true);

      try {
        const [profileRes, complaintsRes] = await Promise.all([
          getWorkerProfile(),
          getWorkerComplaints(),
        ]);
        if (profileRes?.worker) {
          setWorker(profileRes.worker);
        }
        setComplaints(Array.isArray(complaintsRes) ? complaintsRes : []);
      } catch (err) {
        if (err.response?.status === 401) {
          clearWorkerSession();
          toast.error('Session expired. Please sign in again.');
          navigate('/login', { replace: true });
        } else {
          toast.error(err.response?.data?.message || 'Failed to load assigned complaints');
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [navigate]
  );

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  useComplaintLiveSync({
    enabled: hasWorkerToken(),
    onEvent: (payload) => {
      if (!payload) return;
      if (payload.type === 'deleted') {
        const delId = String(payload.complaintId || '');
        setComplaints((prev) => mergeComplaintInList(prev, payload));
        setInspectedComplaint((prev) =>
          prev && String(prev._id || prev.id) === delId ? null : prev
        );
        setEvidenceModalComplaint((prev) =>
          prev && String(prev._id || prev.id) === delId ? null : prev
        );
        return;
      }
      const incoming = payload.complaint;
      if (!incoming) return;
      const cid = String(incoming._id || incoming.id || '');
      const sameWorker =
        (worker?._id && String(incoming.assignedWorker || '') === String(worker._id)) ||
        (worker?.email &&
          String(incoming.assignedWorkerEmail || '').toLowerCase() ===
            String(worker.email).toLowerCase());
      if (sameWorker) {
        setComplaints((prev) => mergeComplaintInList(prev, payload));
        setInspectedComplaint((prev) =>
          prev && String(prev._id || prev.id) === cid ? { ...prev, ...incoming } : prev
        );
        setEvidenceModalComplaint((prev) =>
          prev && String(prev._id || prev.id) === cid ? { ...prev, ...incoming } : prev
        );
      } else {
        // Remove if unassigned away from this worker
        if (cid) {
          setComplaints((prev) => prev.filter((item) => String(item._id || item.id) !== cid));
          setInspectedComplaint((prev) =>
            prev && String(prev._id || prev.id) === cid ? null : prev
          );
        }
      }
    },
    onFocusRefresh: () => fetchDashboardData({ silent: true }),
  });

  const handleLogout = () => {
    clearWorkerSession();
    toast.success('Signed out from Worker Portal');
    navigate('/login');
  };

  const handleCopyId = async (e, formatted) => {
    e.stopPropagation();
    const ok = await copyToClipboard(formatted);
    if (ok) {
      setCopiedId(formatted);
      toast.success(`Copied ${formatted}`);
      setTimeout(() => setCopiedId(null), 1500);
    }
  };

  const openEvidenceModal = (complaint, nextStatus = 'Resolved') => {
    setEvidenceModalComplaint(complaint);
    setTargetModalStatus(nextStatus);
    setEvidencePreviewUrl(complaint?.afterImageUrl || '');
    setEvidenceResult(
      complaint?.afterImageUrl && complaint?.resolutionVerification?.verified
        ? {
            ...complaint.resolutionVerification,
            afterImageUrl: complaint.afterImageUrl,
            afterImageHash: complaint.afterImageHash,
            afterImageFingerprint: complaint.afterImageFingerprint,
          }
        : null
    );
    setWorkerRemarks('');
  };

  const closeEvidenceModal = () => {
    setEvidenceModalComplaint(null);
    setEvidencePreviewUrl('');
    setEvidenceResult(null);
    setWorkerRemarks('');
    setVerifyingEvidence(false);
    setSavingEvidence(false);
  };

  const handleEvidenceFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !evidenceModalComplaint) return;

    const complaintId = evidenceModalComplaint._id || evidenceModalComplaint.id;
    const localPreview = URL.createObjectURL(file);
    setEvidencePreviewUrl(localPreview);
    setEvidenceResult(null);
    setVerifyingEvidence(true);

    try {
      const res = await verifyWorkerResolutionEvidence(complaintId, file);
      setEvidenceResult(res);
      if (res.verified) {
        if (res.afterImageUrl) setEvidencePreviewUrl(res.afterImageUrl);
        toast.success('Evidence verified! Ready to save & sync with Admin Panel.');
      } else {
        toast.error(res.reason || 'Evidence rejected by verification check.');
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to verify resolution image';
      setEvidenceResult({
        verified: false,
        verdict: 'VERIFICATION_ERROR',
        reason: msg,
        checks: {
          isNotDuplicate: false,
          isAuthenticPhoto: false,
          isRelevantScene: false,
          isIssueResolved: false,
        },
      });
      toast.error(msg);
    } finally {
      setVerifyingEvidence(false);
    }
  };

  const handleSaveEvidenceAndStatus = async (e) => {
    e.preventDefault();
    if (!evidenceModalComplaint || !evidenceResult?.verified) {
      toast.error('Please upload a verified resolution evidence photo first.');
      return;
    }

    const complaintId = evidenceModalComplaint._id || evidenceModalComplaint.id;
    setSavingEvidence(true);

    try {
      const payload = {
        status: targetModalStatus,
        remarks: workerRemarks.trim() || undefined,
        afterImageUrl: evidenceResult.afterImageUrl,
        afterImageHash: evidenceResult.afterImageHash,
        afterImageFingerprint: evidenceResult.afterImageFingerprint,
        resolutionVerification: evidenceResult.resolutionVerification || {
          verified: true,
          verdict: evidenceResult.verdict || 'VERIFIED_RESOLUTION',
          reason: evidenceResult.reason || 'Verified by Worker Portal',
          summary: evidenceResult.summary || '',
        },
      };

      const res = await updateWorkerComplaintStatus(complaintId, payload);
      if (res?.complaint) {
        setComplaints((prev) =>
          prev.map((c) => ((c._id || c.id) === complaintId ? res.complaint : c))
        );
        if (inspectedComplaint && (inspectedComplaint._id || inspectedComplaint.id) === complaintId) {
          setInspectedComplaint(res.complaint);
        }
        broadcastLocalComplaintUpdate({
          type: 'updated',
          source: 'worker',
          complaintId,
          complaint: res.complaint,
        });
      }
      if (res?.worker) setWorker(res.worker);

      toast.success(
        targetModalStatus === 'Resolved'
          ? 'Marked Resolved! Evidence synced to Admin Panel & resolution email sent.'
          : `Evidence saved and status updated to ${targetModalStatus}!`
      );
      closeEvidenceModal();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save evidence and status');
    } finally {
      setSavingEvidence(false);
    }
  };

  const handleQuickStatusChange = async (complaint, newStatus) => {
    const complaintId = complaint._id || complaint.id;
    const currentStatus = normalizeComplaintStatus(complaint.status);
    if (newStatus === currentStatus) return;

    // Require verified evidence flow when marking Resolved (unless already has verified afterImageUrl)
    if (newStatus === 'Resolved' && !complaint.afterImageUrl) {
      openEvidenceModal(complaint, 'Resolved');
      return;
    }

    setUpdatingId(complaintId);
    try {
      const res = await updateWorkerComplaintStatus(complaintId, { status: newStatus });
      if (res?.complaint) {
        setComplaints((prev) =>
          prev.map((c) => ((c._id || c.id) === complaintId ? res.complaint : c))
        );
        if (inspectedComplaint && (inspectedComplaint._id || inspectedComplaint.id) === complaintId) {
          setInspectedComplaint(res.complaint);
        }
        broadcastLocalComplaintUpdate({
          type: 'updated',
          source: 'worker',
          complaintId,
          complaint: res.complaint,
        });
      }
      if (res?.worker) setWorker(res.worker);
      toast.success(`Status updated to ${newStatus}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update status');
    } finally {
      setUpdatingId(null);
    }
  };

  // Derived KPI stats
  const stats = useMemo(() => {
    const normalized = complaints.map((c) => normalizeComplaintStatus(c.status));
    return {
      total: complaints.length,
      pendingLike: normalized.filter((s) => ['Pending', 'Approved', 'Assigned'].includes(s)).length,
      inProgress: normalized.filter((s) => s === 'In Progress').length,
      resolved: normalized.filter((s) => s === 'Resolved').length,
      rejected: normalized.filter((s) => s === 'Rejected').length,
    };
  }, [complaints]);

  // Filtered complaints
  const filteredComplaints = useMemo(() => {
    return complaints.filter((c) => {
      const normStatus = normalizeComplaintStatus(c.status);
      const normSeverity = normalizeComplaintSeverity(c.severity);
      const matchesStatus = filterStatus === 'All' || normStatus === filterStatus;
      const matchesSeverity = filterSeverity === 'All' || normSeverity === filterSeverity;
      const matchesSearch = matchesComplaintSearch(c, searchQuery, { includeEmail: true });
      return matchesStatus && matchesSeverity && matchesSearch;
    });
  }, [complaints, filterStatus, filterSeverity, searchQuery]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-[#0284C7] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-medium text-[#64748B]">Loading Field Worker Portal...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {/* Top Header Card */}
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center shrink-0">
              <HardHat className="w-7 h-7 text-[#0284C7]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-extrabold text-[#0F172A] tracking-tight">
                  {worker?.name || 'Field Worker'}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0]">
                  {worker?.status || 'Active'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748B] mt-1">
                <span className="inline-flex items-center gap-1 font-medium text-[#334155]">
                  <Wrench className="w-3.5 h-3.5 text-[#0284C7]" />
                  {worker?.department || 'Municipal Operations'}
                </span>
                {worker?.city && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#64748B]" />
                    {worker.city}
                  </span>
                )}
                {worker?.email && <span>{worker.email}</span>}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => fetchDashboardData({ silent: true })}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white border border-[#E2E8F0] text-[#334155] hover:bg-[#F8FAFC] transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-[#0284C7]' : ''}`} />
              <span>{refreshing ? 'Refreshing...' : 'Refresh Tasks'}</span>
            </button>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {/* KPI Cards Row */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          {[
            { label: 'Total Assigned', value: stats.total, statusFilter: 'All', accent: 'text-[#0F172A]', bg: 'bg-white' },
            { label: 'Queue (Pending / Assigned)', value: stats.pendingLike, statusFilter: 'Assigned', accent: 'text-indigo-700', bg: 'bg-indigo-50/40' },
            { label: 'In Progress', value: stats.inProgress, statusFilter: 'In Progress', accent: 'text-[#0284C7]', bg: 'bg-sky-50/40' },
            { label: 'Resolved', value: stats.resolved, statusFilter: 'Resolved', accent: 'text-emerald-700', bg: 'bg-emerald-50/40' },
            { label: 'Rejected', value: stats.rejected, statusFilter: 'Rejected', accent: 'text-rose-700', bg: 'bg-rose-50/40' },
          ].map((kpi) => {
            const active = filterStatus === kpi.statusFilter;
            return (
              <button
                key={kpi.label}
                onClick={() => setFilterStatus(kpi.statusFilter)}
                className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${kpi.bg} ${
                  active
                    ? 'border-[#0284C7] ring-2 ring-[#0284C7]/15 shadow-sm'
                    : 'border-[#E2E8F0] hover:border-[#CBD5E1] shadow-xs'
                }`}
              >
                <p className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider truncate">
                  {kpi.label}
                </p>
                <p className={`text-2xl font-extrabold mt-1 ${kpi.accent}`}>{kpi.value}</p>
              </button>
            );
          })}
        </div>

        {/* Search + Filters Toolbar */}
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by complaint #ID, issue type, location, or reporter..."
                className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/15"
              />
            </div>

            <div className="inline-flex items-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1 self-start sm:self-auto">
              <button
                onClick={() => setViewMode('cards')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  viewMode === 'cards' ? 'bg-white text-[#0284C7] shadow-xs' : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Cards</span>
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  viewMode === 'list' ? 'bg-white text-[#0284C7] shadow-xs' : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                <ListIcon className="w-3.5 h-3.5" />
                <span>List</span>
              </button>
            </div>
          </div>

          {/* Filter Pills Row */}
          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#F1F5F9]">
            <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider mr-1">
              Status:
            </span>
            {['All', ...WORKER_STATUSES].map((st) => (
              <button
                key={st}
                onClick={() => setFilterStatus(st)}
                className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                  filterStatus === st
                    ? 'bg-[#0284C7] text-white border-[#0284C7]'
                    : 'bg-white text-[#475569] border-[#E2E8F0] hover:bg-[#F8FAFC]'
                }`}
              >
                {st}
              </button>
            ))}

            <span className="text-[#CBD5E1] mx-1 hidden sm:inline">|</span>

            <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider mr-1">
              Severity:
            </span>
            {['All', 'High', 'Medium', 'Low'].map((sev) => (
              <button
                key={sev}
                onClick={() => setFilterSeverity(sev)}
                className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                  filterSeverity === sev
                    ? 'bg-[#0F172A] text-white border-[#0F172A]'
                    : 'bg-white text-[#475569] border-[#E2E8F0] hover:bg-[#F8FAFC]'
                }`}
              >
                {sev}
              </button>
            ))}
          </div>
        </div>

        {/* Assigned Complaints Section */}
        {filteredComplaints.length === 0 ? (
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-12 text-center shadow-xs">
            <div className="w-12 h-12 rounded-2xl bg-[#F1F5F9] text-[#64748B] flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-[#0F172A]">No matching assigned complaints</h3>
            <p className="text-xs text-[#64748B] mt-1">
              {complaints.length === 0
                ? 'Complaints assigned to you by the Admin will appear here automatically.'
                : 'Try adjusting your search or filter pills.'}
            </p>
          </div>
        ) : viewMode === 'cards' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredComplaints.map((c) => {
              const cid = c._id || c.id;
              const formattedId = formatComplaintId(c);
              const normStatus = normalizeComplaintStatus(c.status);
              const normSeverity = normalizeComplaintSeverity(c.severity);
              const deptName = c.department || getDepartment(c.problemType);
              const deptMeta = getDepartmentMeta(deptName);
              const isBusy = updatingId === cid;

              return (
                <div
                  key={cid}
                  className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col"
                >
                  {/* Image Header */}
                  <div
                    onClick={() => setInspectedComplaint(c)}
                    className="relative h-44 bg-[#F1F5F9] cursor-pointer group overflow-hidden"
                  >
                    {c.imageUrl ? (
                      <img
                        src={c.imageUrl}
                        alt={c.problemType}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-[#94A3B8]">
                        No photo uploaded
                      </div>
                    )}

                    {/* Top Left ID Copy Pill */}
                    <button
                      onClick={(e) => handleCopyId(e, formattedId)}
                      className="absolute bottom-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-sm border border-[#E2E8F0] text-[11px] font-bold text-[#0F172A] shadow-xs hover:bg-white cursor-pointer"
                      title="Copy Complaint ID"
                    >
                      <span>#{formattedId}</span>
                      {copiedId === formattedId ? (
                        <Check className="w-3 h-3 text-emerald-600" />
                      ) : (
                        <Copy className="w-3 h-3 text-[#64748B]" />
                      )}
                    </button>

                    {/* Top Right Severity Badge */}
                    <span
                      className={`absolute top-3 right-3 px-2.5 py-0.5 rounded-full text-[11px] font-bold border shadow-xs ${
                        SEVERITY_BADGE_MAP[normSeverity] || SEVERITY_BADGE_MAP.Medium
                      }`}
                    >
                      {normSeverity}
                    </span>

                    {/* Evidence Attached Pill */}
                    {c.afterImageUrl && (
                      <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold shadow-sm">
                        <ShieldCheck className="w-3 h-3" />
                        <span>Evidence Synced</span>
                      </span>
                    )}
                  </div>

                  {/* Card Body */}
                  <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-bold text-[#0F172A] text-base capitalize leading-snug">
                          {c.problemType || 'Civic Issue'}
                        </h3>
                        <span
                          className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold border ${deptMeta.bg} ${deptMeta.text} ${deptMeta.border}`}
                        >
                          {deptMeta.icon} {deptName}
                        </span>
                      </div>

                      <p className="text-xs text-[#64748B] line-clamp-2 leading-relaxed">
                        {c.description || 'No description provided.'}
                      </p>

                      <div className="space-y-1 pt-1 text-[11px] text-[#64748B]">
                        <div className="flex items-start gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#0284C7] shrink-0 mt-0.5" />
                          <span className="line-clamp-1">
                            {c.locationAddress || c.location?.address || 'Location pinned on map'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 truncate">
                            <User className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{c.userName || c.userEmail || 'Citizen'}</span>
                          </span>
                          <span className="inline-flex items-center gap-1 shrink-0">
                            <Clock className="w-3.5 h-3.5" />
                            <span>{new Date(c.createdAt).toLocaleDateString()}</span>
                          </span>
                        </div>
                      </div>

                      {/* Dual Timelines: Resolution Lifecycle + Timebound SLA */}
                      <div className="pt-2 space-y-2">
                        <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-2">
                          <p className="text-[9px] font-bold text-[#64748B] uppercase tracking-wider mb-1">
                            Resolution Lifecycle
                          </p>
                          <StatusTracker status={c.status} size="sm" />
                        </div>
                        <TimeboundTimeline complaint={c} compact />
                      </div>
                    </div>

                    {/* Controls Footer */}
                    <div className="pt-3 border-t border-[#F1F5F9] space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
                          Status
                        </label>
                        <select
                          value={normStatus}
                          disabled={isBusy}
                          onChange={(e) => handleQuickStatusChange(c, e.target.value)}
                          className={`px-3 py-1.5 rounded-full text-xs font-bold border focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20 cursor-pointer disabled:opacity-50 ${
                            STATUS_BADGE_MAP[normStatus] || 'bg-slate-50 text-slate-700 border-slate-200'
                          }`}
                        >
                          {WORKER_STATUSES.map((st) => (
                            <option key={st} value={st} className="bg-white text-[#0F172A]">
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() =>
                            openEvidenceModal(
                              c,
                              normStatus === 'Resolved' ? 'Resolved' : 'Resolved'
                            )
                          }
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-[#0284C7] hover:bg-[#0369A1] text-white shadow-xs transition-colors cursor-pointer"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          <span>{c.afterImageUrl ? 'Update Evidence' : 'Upload Evidence'}</span>
                        </button>
                        <button
                          onClick={() => setInspectedComplaint(c)}
                          className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold bg-[#F0F9FF] hover:bg-[#E0F2FE] text-[#0369A1] border border-[#BAE6FD] transition-colors cursor-pointer"
                          title="Inspect full details & before/after comparison"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden shadow-xs">
            <div className="divide-y divide-[#F1F5F9]">
              {filteredComplaints.map((c) => {
                const cid = c._id || c.id;
                const formattedId = formatComplaintId(c);
                const normStatus = normalizeComplaintStatus(c.status);
                const normSeverity = normalizeComplaintSeverity(c.severity);
                const isBusy = updatingId === cid;

                return (
                  <div
                    key={cid}
                    className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#F8FAFC] transition-colors"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <img
                        src={c.imageUrl}
                        alt={c.problemType}
                        onClick={() => setInspectedComplaint(c)}
                        className="w-14 h-14 rounded-xl object-cover border border-[#E2E8F0] shrink-0 cursor-pointer"
                      />
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm text-[#0F172A] capitalize">
                            {c.problemType}
                          </span>
                          <button
                            onClick={(e) => handleCopyId(e, formattedId)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F1F5F9] border border-[#E2E8F0] text-[11px] font-bold text-[#334155] cursor-pointer"
                          >
                            <span>#{formattedId}</span>
                            {copiedId === formattedId ? (
                              <Check className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              SEVERITY_BADGE_MAP[normSeverity] || SEVERITY_BADGE_MAP.Medium
                            }`}
                          >
                            {normSeverity}
                          </span>
                          {c.afterImageUrl && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                              <ShieldCheck className="w-3 h-3" />
                              Verified Proof
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#64748B] truncate">
                          {c.locationAddress || c.location?.address || 'Location specified'} •{' '}
                          {c.userName || c.userEmail}
                        </p>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1 max-w-xl">
                          <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-1.5 flex items-center justify-between gap-2">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] shrink-0">
                              Lifecycle
                            </span>
                            <StatusTracker status={c.status} compact />
                            <span className="text-[10px] font-semibold text-[#0F172A] shrink-0">
                              {normStatus}
                            </span>
                          </div>
                          <TimeboundTimeline complaint={c} compact />
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <select
                        value={normStatus}
                        disabled={isBusy}
                        onChange={(e) => handleQuickStatusChange(c, e.target.value)}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold border focus:outline-none cursor-pointer ${
                          STATUS_BADGE_MAP[normStatus] || 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {WORKER_STATUSES.map((st) => (
                          <option key={st} value={st} className="bg-white text-[#0F172A]">
                            {st}
                          </option>
                        ))}
                      </select>

                      <button
                        onClick={() => openEvidenceModal(c, 'Resolved')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#0284C7] hover:bg-[#0369A1] text-white cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>{c.afterImageUrl ? 'Update Proof' : 'Upload Evidence'}</span>
                      </button>

                      <button
                        onClick={() => setInspectedComplaint(c)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#F0F9FF] text-[#0369A1] border border-[#BAE6FD] cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Modal 1: Upload & Verify Resolution Evidence */}
      {evidenceModalComplaint && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
              <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between bg-[#F8FAFC]">
                <div>
                  <h2 className="text-base font-extrabold text-[#0F172A] flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-[#0284C7]" />
                    <span>Upload Verified Resolution Evidence</span>
                  </h2>
                  <p className="text-[11px] text-[#64748B] mt-0.5">
                    Checked automatically for duplicates, AI-generated/screenshots, scene match & resolution. Synced directly to Admin Panel.
                  </p>
                </div>
                <button
                  onClick={closeEvidenceModal}
                  className="p-1.5 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-slate-200/60 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveEvidenceAndStatus} className="p-6 space-y-4 overflow-y-auto">
                {/* Complaint Before vs After Preview */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold uppercase text-[#64748B]">
                      Original Issue (#{formatComplaintId(evidenceModalComplaint)})
                    </span>
                    <img
                      src={evidenceModalComplaint.imageUrl}
                      alt="Reported Issue"
                      className="w-full h-28 object-cover rounded-xl border border-[#E2E8F0]"
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold uppercase text-[#0284C7]">
                      Resolution Evidence
                    </span>
                    {evidencePreviewUrl ? (
                      <img
                        src={evidencePreviewUrl}
                        alt="Evidence Preview"
                        className={`w-full h-28 object-cover rounded-xl border-2 ${
                          evidenceResult?.verified
                            ? 'border-emerald-500'
                            : evidenceResult && !evidenceResult.verified
                            ? 'border-rose-400'
                            : 'border-[#BAE6FD]'
                        }`}
                      />
                    ) : (
                      <div className="w-full h-28 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] flex items-center justify-center text-[11px] text-[#94A3B8]">
                        No photo selected
                      </div>
                    )}
                  </div>
                </div>

                {/* Upload Controls */}
                <div className="space-y-2">
                  <label className="flex flex-col items-center justify-center p-4 rounded-xl border-2 border-dashed border-[#CBD5E1] hover:border-[#0284C7] hover:bg-[#F0F9FF]/40 transition-colors cursor-pointer">
                    <div className="w-9 h-9 rounded-full bg-[#EFF6FF] text-[#0284C7] flex items-center justify-center mb-1.5">
                      <Upload className="w-4 h-4" />
                    </div>
                    <span className="text-xs font-bold text-[#0F172A]">
                      Click to upload resolved image
                    </span>
                    <span className="text-[11px] text-[#64748B]">JPG, PNG up to 10MB</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleEvidenceFileChange}
                      className="hidden"
                    />
                  </label>

                  <label className="w-full py-2 rounded-xl border border-[#BAE6FD] bg-[#F0F9FF] hover:bg-[#E0F2FE] text-[#0369A1] text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors">
                    <Camera className="w-4 h-4" />
                    <span>Snap Photo with Camera</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handleEvidenceFileChange}
                      className="hidden"
                    />
                  </label>
                </div>

                {/* Verification Banner (identical 4-layer check feedback as Admin Panel) */}
                <ResolutionVerificationBanner
                  verifying={verifyingEvidence}
                  result={evidenceResult}
                />

                {/* Status to apply + Remarks */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">
                      Set Complaint Status
                    </label>
                    <select
                      value={targetModalStatus}
                      onChange={(e) => setTargetModalStatus(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-[#CBD5E1] bg-white focus:outline-none focus:border-[#0284C7]"
                    >
                      <option value="Resolved">Resolved (Notify Citizen)</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Approved">Approved</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">
                      Work Summary Note (Optional)
                    </label>
                    <input
                      type="text"
                      value={workerRemarks}
                      onChange={(e) => setWorkerRemarks(e.target.value)}
                      placeholder="e.g. Cleared debris & repaired drain"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#CBD5E1] focus:outline-none focus:border-[#0284C7]"
                    />
                  </div>
                </div>

                {/* Modal Actions */}
                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={closeEvidenceModal}
                    className="flex-1 py-2.5 rounded-xl border border-[#CBD5E1] text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={verifyingEvidence || savingEvidence || !evidenceResult?.verified}
                    className="flex-1 py-2.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
                  >
                    {savingEvidence
                      ? 'Saving & Syncing...'
                      : verifyingEvidence
                      ? 'Verifying Photo...'
                      : 'Confirm & Sync to Admin'}
                  </button>
                </div>
              </form>
            </div>
          </div>
      )}

      {/* Modal 2: Complaint Inspector Modal */}
      {inspectedComplaint && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
              <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between bg-[#F8FAFC]">
                <div className="flex items-center gap-2.5">
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#EFF6FF] text-[#0369A1] border border-[#BAE6FD]">
                    #{formatComplaintId(inspectedComplaint)}
                  </span>
                  <h2 className="text-base font-extrabold text-[#0F172A] capitalize">
                    {inspectedComplaint.problemType}
                  </h2>
                </div>
                <button
                  onClick={() => setInspectedComplaint(null)}
                  className="p-1.5 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-slate-200/60 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 space-y-5 overflow-y-auto">
                {/* Photos */}
                <div className={`grid gap-4 ${inspectedComplaint.afterImageUrl ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                      Reported Issue Photo
                    </span>
                    <img
                      src={inspectedComplaint.imageUrl}
                      alt="Reported"
                      className="w-full h-52 object-cover rounded-xl border border-[#E2E8F0]"
                    />
                  </div>
                  {inspectedComplaint.afterImageUrl && (
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Verified Resolution Evidence
                      </span>
                      <img
                        src={inspectedComplaint.afterImageUrl}
                        alt="Resolved Proof"
                        className="w-full h-52 object-cover rounded-xl border-2 border-emerald-500"
                      />
                    </div>
                  )}
                </div>

                {/* Metadata Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-4 text-xs">
                  <div>
                    <span className="text-[#64748B] block">Status</span>
                    <span className="font-bold text-[#0F172A]">
                      {normalizeComplaintStatus(inspectedComplaint.status)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#64748B] block">Severity</span>
                    <span className="font-bold text-[#0F172A]">
                      {normalizeComplaintSeverity(inspectedComplaint.severity)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#64748B] block">Citizen Reporter</span>
                    <span className="font-semibold text-[#0F172A]">
                      {inspectedComplaint.userName || 'Citizen'}{' '}
                      {inspectedComplaint.userEmail ? `(${inspectedComplaint.userEmail})` : ''}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#64748B] block">Location</span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-medium text-[#0F172A] truncate">
                        {inspectedComplaint.locationAddress || inspectedComplaint.location?.address || 'Not specified'}
                      </span>
                      {inspectedComplaint.location?.lat && inspectedComplaint.location?.lng && (
                        <a
                          href={`https://maps.google.com/?q=${inspectedComplaint.location.lat},${inspectedComplaint.location.lng}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#0284C7] hover:underline inline-flex items-center gap-0.5 shrink-0 font-semibold"
                        >
                          Map <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                {/* Dual Timelines: Resolution Lifecycle + Timebound SLA */}
                <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] mb-2">
                      Resolution Lifecycle
                    </p>
                    <StatusTracker status={inspectedComplaint.status} />
                  </div>
                  <TimeboundTimeline complaint={inspectedComplaint} />
                </div>

                {/* Description */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-1.5">
                    Description
                  </h4>
                  <p className="text-sm text-[#334155] leading-relaxed bg-[#F8FAFC] p-3.5 rounded-xl border border-[#E2E8F0]">
                    {inspectedComplaint.description || 'No description provided.'}
                  </p>
                </div>

                {/* Timeline */}
                {Array.isArray(inspectedComplaint.timeline) && inspectedComplaint.timeline.length > 0 && (
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-2">
                      Activity Timeline
                    </h4>
                    <div className="space-y-2">
                      {inspectedComplaint.timeline.slice(-6).reverse().map((item, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-start justify-between gap-3 text-xs"
                        >
                          <div>
                            <span className="font-bold text-[#0F172A]">{item.status}</span>
                            <span className="text-[#64748B]"> by {item.updatedBy || 'System'}</span>
                            {item.remarks && <p className="text-[#475569] mt-0.5">{item.remarks}</p>}
                          </div>
                          <span className="text-[11px] text-[#94A3B8] shrink-0">
                            {item.timestamp ? new Date(item.timestamp).toLocaleString() : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
                  <button
                    onClick={() => {
                      const target = inspectedComplaint;
                      setInspectedComplaint(null);
                      openEvidenceModal(target, 'Resolved');
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#0284C7] hover:bg-[#0369A1] text-white cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{inspectedComplaint.afterImageUrl ? 'Update Resolution Proof' : 'Upload Proof & Resolve'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
      )}
    </div>
  );
};

export default WorkerDashboard;
