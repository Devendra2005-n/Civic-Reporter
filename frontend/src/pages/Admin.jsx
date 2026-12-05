import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, useMotionValue, useTransform, animate } from 'framer-motion';
import { 
  ShieldCheck, CheckCircle2, Clock, AlertTriangle, MapPin, 
  User, X, Users, Trash2, Shield, UserPlus, Check, XCircle, 
  BarChart3, Map, HelpCircle, Download, FileText, Sparkles,
  TrendingUp, Activity, Filter, Search, ChevronDown, MoreHorizontal, Mail, Copy,
  Camera, UploadCloud, Image as ImageIcon, RefreshCw, Eye, ArrowUpRight,
  SlidersHorizontal, CheckSquare, Square, AlertCircle, Building2,
  Briefcase, History, DownloadCloud, ArrowRight, ExternalLink, Award,
  AlertOctagon, CheckCheck, ListFilter, HardHat, Phone, Send, UserCheck, Plus, PhoneCall, Flag,
  LayoutGrid, List, Pencil
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { 
  PieChart, Pie, Cell, Tooltip as RechartsTooltip, Legend, ResponsiveContainer, 
  BarChart, Bar, XAxis, YAxis, CartesianGrid 
} from 'recharts';
import { GoogleMap, InfoWindowF } from '@react-google-maps/api';
import { useSharedGoogleMaps, getComplaintCoords, getHotspotCluster, focusMapOnHotspot } from '../config/googleMaps';
import AdvancedMarker from '../components/AdvancedMarker';
import html2pdf from 'html2pdf.js';
import PDFReport from '../components/Admin/PDFReport';
import StatusTracker from '../components/StatusTracker';
import TimeboundTimeline from '../components/TimeboundTimeline';
import ResolutionVerificationBanner from '../components/ResolutionVerificationBanner';
import { copyToClipboard } from '../utils/clipboard';
import { formatComplaintId, matchesComplaintSearch } from '../utils/formatters';
import { getDepartment } from '../utils/departments';
import { useComplaintLiveSync, mergeComplaintInList, broadcastLocalComplaintUpdate } from '../hooks/useComplaintLiveSync';
import { normalizeComplaintStatus, normalizeComplaintSeverity } from '../utils/complaintConstants';
import {
  getComplaints,
  getUsers,
  getAdminRequests,
  updateComplaint,
  deleteComplaint,
  promoteUser,
  demoteUser,
  approveAdminRequest,
  rejectAdminRequest,
  sendComplaintEmail,
  updateUserReputation,
  verifyResolutionEvidence,
  getWorkers,
  createWorker,
  updateWorker,
  deleteWorker,
  updateWorkerStatus,
  assignWorkerToComplaint
} from '../services/api';

// Cohesive palette matching the User panel (SaaS Light Theme)
const STATUS_COLORS = { 
  'Pending': '#F59E0B', 
  'In Progress': '#0284C7', 
  'Resolved': '#16A34A' 
};

const PRIORITY_COLORS = {
  'High': '#EF4444',
  'Medium': '#F97316',
  'Low': '#10B981',
};

const WORKER_DEPARTMENTS = [
  'Sanitation',
  'Water & Sewage',
  'Road & Infrastructure',
  'Electricity',
];

const normalizeWorkerDepartment = (dept) => {
  if (WORKER_DEPARTMENTS.includes(dept)) return dept;
  const lower = String(dept || '').toLowerCase();
  if (lower.includes('sanitation') || lower.includes('waste') || lower.includes('garbage')) return 'Sanitation';
  if (lower.includes('water') || lower.includes('sewage') || lower.includes('drain')) return 'Water & Sewage';
  if (lower.includes('electric') || lower.includes('light')) return 'Electricity';
  return 'Road & Infrastructure';
};

// Department visual styling & icon metadata

const DEPT_META = {
  'Road & Infrastructure Department': { icon: '🛣️', bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200' },
  'Sanitation Department': { icon: '🗑️', bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
  'Electricity Department': { icon: '⚡', bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
  'Water & Sewage Department': { icon: '💧', bg: 'bg-sky-50', text: 'text-sky-700', border: 'border-sky-200' },
  'Parks & Environment Department': { icon: '🌳', bg: 'bg-teal-50', text: 'text-teal-700', border: 'border-teal-200' },
  'Pollution Control Department': { icon: '🌫️', bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200' },
  'Traffic & Transport Department': { icon: '🚦', bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
  'General Municipal Department': { icon: '🏛️', bg: 'bg-slate-50', text: 'text-slate-700', border: 'border-slate-200' },
};

// Animated Counter Component
const AnimatedCounter = ({ value, duration = 1.6 }) => {
  const count = useMotionValue(0);
  const rounded = useTransform(count, (latest) => Math.round(latest));
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    const controls = animate(count, value || 0, {
      duration,
      ease: "easeOut",
    });
    return controls.stop;
  }, [value, count, duration]);

  useEffect(() => {
    return rounded.on("change", (v) => setDisplayValue(v));
  }, [rounded]);

  return <span>{displayValue.toLocaleString()}</span>;
};

// Modern SaaS Stat Card matching User Dashboard
const StatCard = ({ value, label, subtext, icon: Icon, variant = 'blue', trend = null, delay = 0 }) => {
  const themes = {
    blue: {
      bgIcon: 'bg-[#F0F9FF]',
      borderIcon: 'border-[#BAE6FD]',
      textIcon: 'text-[#0284C7]',
      accentBadge: 'bg-[#EFF6FF] text-[#0284C7]',
    },
    amber: {
      bgIcon: 'bg-[#FFFBEB]',
      borderIcon: 'border-[#FDE68A]',
      textIcon: 'text-[#D97706]',
      accentBadge: 'bg-[#FFFBEB] text-[#D97706]',
    },
    emerald: {
      bgIcon: 'bg-[#F0FDF4]',
      borderIcon: 'border-[#BBF7D0]',
      textIcon: 'text-[#16A34A]',
      accentBadge: 'bg-[#F0FDF4] text-[#16A34A]',
    },
    rose: {
      bgIcon: 'bg-[#FFF1F2]',
      borderIcon: 'border-[#FECDD3]',
      textIcon: 'text-[#E11D48]',
      accentBadge: 'bg-[#FFF1F2] text-[#E11D48]',
    },
    indigo: {
      bgIcon: 'bg-[#EEF2FF]',
      borderIcon: 'border-[#C7D2FE]',
      textIcon: 'text-[#4F46E5]',
      accentBadge: 'bg-[#EEF2FF] text-[#4F46E5]',
    },
    purple: {
      bgIcon: 'bg-[#FAF5FF]',
      borderIcon: 'border-[#E9D5FF]',
      textIcon: 'text-[#9333EA]',
      accentBadge: 'bg-[#FAF5FF] text-[#9333EA]',
    },
  };

  const theme = themes[variant] || themes.blue;

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay, ease: "easeOut" }}
      whileHover={{ y: -3 }}
      className="bg-white p-5 rounded-2xl border border-[#E2E8F0] shadow-xs hover:shadow-md transition-all flex flex-col justify-between group"
    >
      <div className="flex items-center justify-between mb-3">
        <div className={`w-11 h-11 rounded-xl ${theme.bgIcon} ${theme.borderIcon} border flex items-center justify-center shrink-0 transition-transform group-hover:scale-105`}>
          <Icon className={`w-5 h-5 ${theme.textIcon}`} />
        </div>
        {trend && (
          <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${theme.accentBadge}`}>
            {trend}
          </span>
        )}
      </div>

      <div>
        <p className="text-xs font-semibold text-[#64748B] uppercase tracking-wider mb-1">
          {label}
        </p>
        <p className="text-3xl font-extrabold text-[#0F172A] tracking-tight">
          <AnimatedCounter value={value} />
        </p>
        {subtext && (
          <p className="text-xs text-[#94A3B8] mt-1 font-medium truncate">
            {subtext}
          </p>
        )}
      </div>
    </motion.div>
  );
};

// Map container configuration
const mapContainerStyle = { width: '100%', height: '100%', borderRadius: '1rem' };

const Admin = () => {
  const navigate = useNavigate();
  const { adminUser: user, adminData: userData } = useAuth();
  const { currentLang, translateString } = useLanguage();
  const tr = useCallback((text) => translateString(text, currentLang), [currentLang, translateString]);
  const [activeTab, setActiveTab] = useState('dashboard'); // 'dashboard' | 'complaints' | 'departments' | 'flagged' | 'map' | 'users' | 'audit'
  
  // Complaints State
  const [complaints, setComplaints] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('All');
  const [filterSeverity, setFilterSeverity] = useState('All');
  const [filterDepartment, setFilterDepartment] = useState('All');
  const [complaintsViewMode, setComplaintsViewMode] = useState('grid'); // 'grid' | 'list'
  const [loadingComplaints, setLoadingComplaints] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  
  // Bulk selection state
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [bulkActionRunning, setBulkActionRunning] = useState(false);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [modalType, setModalType] = useState(null); // 'resolve', 'verification', 'remark', 'letter'
  const [modalTarget, setModalTarget] = useState(null);
  const [modalInput, setModalInput] = useState('');

  // Users State
  const [users, setUsers] = useState([]);
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [adminRequests, setAdminRequests] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [selectedMapMarker, setSelectedMapMarker] = useState(null);
  const [adminMapInstance, setAdminMapInstance] = useState(null);
  const [mapHighPriorityOnly, setMapHighPriorityOnly] = useState(false);
  
  // Audit Log State
  const [auditFilter, setAuditFilter] = useState('All');
  const [auditSearchQuery, setAuditSearchQuery] = useState('');

  // PDF Reference
  const pdfRef = useRef();
  const [printingComplaint, setPrintingComplaint] = useState(null);

  // Resolve image upload state
  const [resolveFile, setResolveFile] = useState(null);
  const [resolvePreview, setResolvePreview] = useState(null);
  const [resolveUploading, setResolveUploading] = useState(false);
  const [resolveVerifyResult, setResolveVerifyResult] = useState(null);
  const resolveInputRef = useRef(null);
  const resolveCameraRef = useRef(null);
  const [copiedId, setCopiedId] = useState(null);

  // Field Workers & Email Assignment State
  const [workers, setWorkers] = useState([]);
  const [loadingWorkers, setLoadingWorkers] = useState(false);
  const [workerModalOpen, setWorkerModalOpen] = useState(false);
  const [editingWorkerId, setEditingWorkerId] = useState(null);
  const [newWorkerData, setNewWorkerData] = useState({
    name: '',
    phone: '',
    email: '',
    department: 'Sanitation',
    age: '',
    city: '',
    status: 'Active',
    activeTasksCount: 0,
    password: '',
  });
  const [submittingWorker, setSubmittingWorker] = useState(false);
  const [workerSearchQuery, setWorkerSearchQuery] = useState('');
  const [workerFilterDept, setWorkerFilterDept] = useState('All');

  // Assign Worker Modal State
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [selectedComplaintForAssign, setSelectedComplaintForAssign] = useState(null);
  const [selectedWorkerId, setSelectedWorkerId] = useState('');
  const [assignWorkerEmail, setAssignWorkerEmail] = useState('');
  const [assigningWorker, setAssigningWorker] = useState(false);

  const severityValue = { High: 3, Medium: 2, Low: 1 };

  const { isLoaded, loadError } = useSharedGoogleMaps();

  const fetchComplaints = async (isManual = false) => {
    if (isManual) setIsRefreshing(true);
    try {
      const res = await getComplaints();
      const list = Array.isArray(res.data) ? [...res.data] : [];
      const sorted = list.sort((a, b) => {
        const valA = severityValue[normalizeComplaintSeverity(a.severity)] || 2;
        const valB = severityValue[normalizeComplaintSeverity(b.severity)] || 2;
        if (valA !== valB) {
          return valB - valA;
        }
        return new Date(b.createdAt) - new Date(a.createdAt);
      });
      setComplaints(sorted);
      const validIds = new Set(sorted.map(c => c.id || c._id));
      setSelectedIds(prev => {
        if (prev.size === 0) return prev;
        const next = new Set([...prev].filter(id => validIds.has(id)));
        return next.size === prev.size ? prev : next;
      });
      if (isManual) toast.success(tr('Complaints updated'));
    } catch (err) {
      console.error("fetchComplaints error:", err);
      toast.error(tr('Failed to load complaints'));
    } finally {
      setLoadingComplaints(false);
      if (isManual) setIsRefreshing(false);
    }
  };

  const fetchUsersData = async () => {
    setLoadingUsers(true);
    try {
      const [usersRes, reqsRes] = await Promise.all([
        getUsers(),
        getAdminRequests()
      ]);
      setUsers(usersRes.data || []);
      setAdminRequests(reqsRes.data || []);
    } catch (err) {
      if (err?.response?.status !== 401) {
        console.error("fetchUsersData error:", err);
      }
    } finally {
      setLoadingUsers(false);
    }
  };

  const fetchWorkersData = async () => {
    setLoadingWorkers(true);
    try {
      const res = await getWorkers();
      setWorkers(res.data || []);
    } catch (err) {
      console.error("fetchWorkersData error:", err);
    } finally {
      setLoadingWorkers(false);
    }
  };

  const resetWorkerForm = () => {
    setEditingWorkerId(null);
    setNewWorkerData({
      name: '',
      phone: '',
      email: '',
      department: 'Sanitation',
      age: '',
      city: '',
      status: 'Active',
      activeTasksCount: 0,
      password: '',
    });
  };

  const openCreateWorkerModal = () => {
    resetWorkerForm();
    setWorkerModalOpen(true);
  };

  const openEditWorkerModal = (worker) => {
    setEditingWorkerId(worker._id || worker.id);
    setNewWorkerData({
      name: worker.name || '',
      phone: worker.phone || '',
      email: worker.email || '',
      department: normalizeWorkerDepartment(worker.department),
      age: worker.age ?? '',
      city: worker.city || '',
      status: worker.status || 'Active',
      activeTasksCount: worker.activeTasksCount ?? 0,
      password: '',
    });
    setWorkerModalOpen(true);
  };

  const handleSubmitWorker = async (e) => {
    e.preventDefault();
    if (!newWorkerData.name || !newWorkerData.email || !newWorkerData.city || !newWorkerData.age) {
      toast.error(tr("Please fill all required worker details (name, email, age, city)"));
      return;
    }
    setSubmittingWorker(true);
    try {
      if (editingWorkerId) {
        await updateWorker(editingWorkerId, newWorkerData);
        toast.success(tr(`Worker "${newWorkerData.name}" updated successfully!`));
        fetchComplaints();
      } else {
        await createWorker(newWorkerData);
        toast.success(tr(`Worker "${newWorkerData.name}" registered successfully!`));
      }
      setWorkerModalOpen(false);
      resetWorkerForm();
      fetchWorkersData();
    } catch (err) {
      toast.error(tr(err.response?.data?.message || (editingWorkerId ? "Failed to update worker" : "Failed to register worker")));
    } finally {
      setSubmittingWorker(false);
    }
  };

  const handleDeleteWorker = async (id, name) => {
    if (!window.confirm(tr(`Are you sure you want to remove worker "${name}"?`))) return;
    try {
      await deleteWorker(id);
      toast.success(tr("Worker removed successfully"));
      fetchWorkersData();
    } catch (err) {
      toast.error(tr(err.response?.data?.message || "Failed to remove worker"));
    }
  };

  const handleStatusChangeWorker = async (id, status) => {
    try {
      await updateWorkerStatus(id, status);
      toast.success(tr(`Status updated to ${status}`));
      fetchWorkersData();
    } catch (err) {
      toast.error(tr("Failed to update status"));
    }
  };

  const handleOpenAssignModal = (complaint) => {
    const existingWorkerId =
      typeof complaint.assignedWorker === 'object' && complaint.assignedWorker !== null
        ? (complaint.assignedWorker._id || complaint.assignedWorker.id || '')
        : (complaint.assignedWorker || '');
    const matchedWorker = workers.find(w => (w._id || w.id) === existingWorkerId);
    setSelectedComplaintForAssign(complaint);
    setSelectedWorkerId(matchedWorker ? (matchedWorker._id || matchedWorker.id) : '');
    setAssignWorkerEmail(complaint.assignedWorkerEmail || matchedWorker?.email || '');
    setAssignModalOpen(true);
  };

  const handleAssignWorkerSubmit = async (e) => {
    e?.preventDefault?.();
    if (!selectedWorkerId || !selectedComplaintForAssign) {
      toast.error(tr("Please select a worker to assign"));
      return;
    }
    const chosenWorker = workers.find(w => (w._id || w.id) === selectedWorkerId);
    const targetEmail = (assignWorkerEmail || chosenWorker?.email || '').trim();
    if (!targetEmail) {
      toast.error(tr("Please enter the worker's email address for Nodemailer dispatch"));
      return;
    }

    setAssigningWorker(true);
    const complaintId = selectedComplaintForAssign.id || selectedComplaintForAssign._id;
    try {
      const res = await assignWorkerToComplaint(complaintId, selectedWorkerId, targetEmail);
      const emailResult = res.data?.emailResult || res.data?.smsResult;
      if (res.data?.complaint) {
        broadcastLocalComplaintUpdate({
          type: 'assigned',
          source: 'admin',
          complaintId,
          complaint: res.data.complaint,
        });
      }
      if (emailResult?.success) {
        toast.success(tr(`Assigned to ${chosenWorker?.name || 'Worker'}! Task email sent to ${targetEmail} 📧`), { duration: 6000 });
      } else {
        toast.error(tr(`Assigned, but email failed: ${emailResult?.message || 'Email error'}`), { duration: 7000 });
      }
      setAssignModalOpen(false);
      setSelectedComplaintForAssign(null);
      setSelectedWorkerId('');
      setAssignWorkerEmail('');
      fetchComplaints();
      fetchWorkersData();
    } catch (err) {
      toast.error(tr(err.response?.data?.message || "Failed to assign worker"));
    } finally {
      setAssigningWorker(false);
    }
  };

  useEffect(() => {
    fetchComplaints();
    if (user) {
      fetchUsersData();
      fetchWorkersData();
    }
  }, [user]);

  useComplaintLiveSync({
    enabled: true,
    onEvent: (payload) => {
      setComplaints((prev) => {
        const merged = mergeComplaintInList(prev, payload);
        return [...merged].sort((a, b) => {
          const valA = severityValue[normalizeComplaintSeverity(a.severity)] || 2;
          const valB = severityValue[normalizeComplaintSeverity(b.severity)] || 2;
          if (valA !== valB) return valB - valA;
          return new Date(b.createdAt) - new Date(a.createdAt);
        });
      });
      if (payload?.source === 'worker' && user) {
        fetchWorkersData();
      }
    },
    onFocusRefresh: () => {
      fetchComplaints(false);
      if (user) fetchWorkersData();
    },
  });

  // --- Complaints Actions ---

  const handleStatusChange = async (id, currentStatus, newStatus) => {
    if (currentStatus === newStatus) return;
    
    if (newStatus === 'Resolved') {
      setModalTarget({ id, currentStatus, newStatus });
      setModalType('resolve');
      setModalInput('');
      setResolveFile(null);
      setResolvePreview(null);
      setResolveVerifyResult(null);
      setModalOpen(true);
      return;
    }

    try {
      const res = await updateComplaint(id, { status: newStatus });
      if (res?.data) {
        broadcastLocalComplaintUpdate({
          type: 'updated',
          source: 'admin',
          complaintId: id,
          complaint: res.data,
        });
      }
      toast.success(tr(`Status updated to ${newStatus}`));
      fetchComplaints();
    } catch (err) {
      toast.error(tr('Failed to update status'));
    }
  };

  const handleResolveFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/') || !modalTarget?.id) return;
    setResolveFile(file);
    setResolvePreview(URL.createObjectURL(file));
    setResolveVerifyResult(null);
    setResolveUploading(true);
    try {
      const verifyRes = await verifyResolutionEvidence(modalTarget.id, file);
      setResolveVerifyResult(verifyRes.data);
      if (verifyRes.data?.verified) {
        toast.success(tr('Resolution evidence verified ✅'));
      } else {
        toast.error(verifyRes.data?.reason || tr('Uploaded evidence failed verification'));
      }
    } catch (err) {
      const errMsg = err.response?.data?.reason || err.response?.data?.message || tr('Failed to verify resolution image');
      setResolveVerifyResult({
        verified: false,
        verdict: 'VERIFICATION_ERROR',
        reason: errMsg,
        checks: { isNotDuplicate: false, isAuthenticPhoto: false, isRelevantScene: false, isIssueResolved: false },
      });
      toast.error(errMsg);
    } finally {
      setResolveUploading(false);
    }
  };

  const submitModal = async () => {
    if (!modalTarget) return;
    try {
      if (modalType === 'resolve') {
        if (resolveFile && !resolveVerifyResult?.verified) {
          toast.error(tr('Please upload a verified resolution photo or remove the rejected photo.'));
          return;
        }
        const payload = {
          status: 'Resolved',
          afterImageUrl: resolveVerifyResult?.afterImageUrl || '',
        };
        if (resolveVerifyResult?.verified) {
          payload.afterImageHash = resolveVerifyResult.afterImageHash || '';
          payload.afterImageFingerprint = resolveVerifyResult.afterImageFingerprint || '';
          payload.resolutionVerification = {
            verified: true,
            verdict: resolveVerifyResult.verdict,
            summary: resolveVerifyResult.summary,
            checks: resolveVerifyResult.checks,
            metrics: resolveVerifyResult.metrics,
            checkedAt: resolveVerifyResult.checkedAt || new Date().toISOString(),
          };
        }
        const res = await updateComplaint(modalTarget.id, payload);
        if (res?.data) {
          broadcastLocalComplaintUpdate({ type: 'updated', source: 'admin', complaintId: modalTarget.id, complaint: res.data });
        }
        toast.success(tr('Issue marked as Resolved ✅'));
        setResolveFile(null);
        setResolvePreview(null);
        setResolveVerifyResult(null);
      } else if (modalType === 'verification') {
        const updates = {
          verificationStatus: modalTarget.newVerification,
          adminRemarks: modalInput || `Verification status overridden to ${modalTarget.newVerification}`,
        };
        if (modalTarget.newVerification === 'Approved manually') {
          updates.spamStatus = 'clean';
          updates.flagReason = '';
        }
        const res = await updateComplaint(modalTarget.id, updates);
        if (res?.data) {
          broadcastLocalComplaintUpdate({ type: 'updated', source: 'admin', complaintId: modalTarget.id, complaint: res.data });
        }
        toast.success(tr('Verification updated'));
      } else if (modalType === 'remark') {
         const res = await updateComplaint(modalTarget.id, {
           adminRemarks: modalInput
         });
         if (res?.data) {
           broadcastLocalComplaintUpdate({ type: 'updated', source: 'admin', complaintId: modalTarget.id, complaint: res.data });
         }
         toast.success(tr('Remark added to timeline!'));
      } else if (modalType === 'flag') {
         const reason = modalInput.trim() || 'Flagged by admin for review';
         const res = await updateComplaint(modalTarget.id, {
           spamStatus: 'flagged',
           verificationStatus: 'Suspicious',
           flagReason: reason,
           adminRemarks: reason,
         });
         if (res?.data) {
           broadcastLocalComplaintUpdate({ type: 'updated', source: 'admin', complaintId: modalTarget.id, complaint: res.data });
         }
         toast.success(tr('Complaint moved to Flagged Queue 🚩'));
      }
      setModalOpen(false);
      fetchComplaints();
    } catch (err) {
      toast.error(tr('Failed to process modal action'));
    }
  };

  const openFlagModal = (c) => {
    const alreadyFlagged = c.spamStatus === 'flagged' || c.verificationStatus === 'Suspicious';
    setModalTarget({
      id: c.id || c._id,
      problemType: c.problemType,
      alreadyFlagged,
    });
    setModalType('flag');
    setModalInput(c.flagReason || '');
    setModalOpen(true);
  };

  const handleUnflagComplaint = async () => {
    if (!modalTarget?.id) return;
    try {
      const res = await updateComplaint(modalTarget.id, {
        spamStatus: 'clean',
        verificationStatus: 'Pending',
        flagReason: '',
        adminRemarks: 'Unflagged by admin',
      });
      if (res?.data) {
        broadcastLocalComplaintUpdate({ type: 'updated', source: 'admin', complaintId: modalTarget.id, complaint: res.data });
      }
      toast.success(tr('Complaint removed from Flagged Queue'));
      setModalOpen(false);
      fetchComplaints();
    } catch (err) {
      toast.error(tr('Failed to unflag complaint'));
    }
  };

  const openVerificationModal = (c, newStatus) => {
    setModalTarget({ id: c.id || c._id, newVerification: newStatus });
    setModalType('verification');
    setModalInput('');
    setModalOpen(true);
  };
  
  const openRemarkModal = (c) => {
      setModalTarget({ id: c.id || c._id });
      setModalType('remark');
      setModalInput('');
      setModalOpen(true);
  };

  const openLetterModal = (c) => {
      setModalTarget({ 
        formalLetter: c.formalLetter, 
        translatedLetter: c.translatedLetter, 
        language: c.translatedLanguage,
        id: c.id || c._id
      });
      setModalType('letter');
      setModalOpen(true);
  };

  const handleDeleteComplaint = async (id) => {
    if (!window.confirm(tr("Delete this complaint? This cannot be undone."))) return;
    try {
      await deleteComplaint(id);
      broadcastLocalComplaintUpdate({ type: 'deleted', source: 'admin', complaintId: id });
      setSelectedIds(prev => {
        if (!prev.has(id)) return prev;
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      toast.success(tr("Complaint deleted successfully"));
      fetchComplaints();
    } catch (err) {
      toast.error(tr("Failed to delete complaint"));
    }
  };

  // Mark as Spam + update reputation
  const handleMarkSpam = async (complaint) => {
    if (!window.confirm(tr(`Mark this complaint as SPAM? This will penalize the user's reputation.`))) return;
    try {
      const targetId = complaint.id || complaint._id;
      const res = await updateComplaint(targetId, {
        status: 'Rejected',
        verificationStatus: 'Spam',
        spamStatus: 'spam',
        adminRemarks: 'Marked as spam by admin'
      });
      setComplaints(prev => prev.map(item => (item.id || item._id) === targetId ? res.data : item));
      broadcastLocalComplaintUpdate({ type: 'updated', source: 'admin', complaintId: targetId, complaint: res.data });
      if (complaint.userId && complaint.userId !== 'anonymous') {
        try {
          await updateUserReputation(complaint.userId, 'spam');
        } catch {}
      }
      toast.success(tr('Complaint marked as spam ⚠️'));
      fetchComplaints();
    } catch (err) {
      toast.error(tr('Failed to mark as spam'));
    }
  };

  // Approve complaint + update reputation
  const handleApproveComplaint = async (complaint) => {
    try {
      const targetId = complaint.id || complaint._id;
      const normStatus = normalizeComplaintStatus(complaint.status);
      const nextStatus = ['Assigned', 'In Progress', 'Resolved'].includes(normStatus) ? normStatus : 'Approved';
      const res = await updateComplaint(targetId, {
        status: nextStatus,
        verificationStatus: 'Verified',
        spamStatus: 'clean',
        flagReason: '',
        adminRemarks: 'Verified by admin'
      });
      setComplaints(prev => prev.map(item => (item.id || item._id) === targetId ? res.data : item));
      broadcastLocalComplaintUpdate({ type: 'updated', source: 'admin', complaintId: targetId, complaint: res.data });
      if (complaint.userId && complaint.userId !== 'anonymous') {
        try {
          await updateUserReputation(complaint.userId, 'valid');
        } catch {}
      }
      toast.success(tr('Complaint verified & approved ✅'));
      fetchComplaints();
    } catch (err) {
      toast.error(tr('Failed to verify complaint'));
    }
  };

  // Reject complaint + update reputation
  const handleRejectComplaint = async (complaint) => {
    try {
      const targetId = complaint.id || complaint._id;
      const res = await updateComplaint(targetId, {
        status: 'Rejected',
        verificationStatus: 'Rejected',
        spamStatus: 'clean',
        flagReason: '',
        adminRemarks: 'Rejected by admin'
      });
      setComplaints(prev => prev.map(item => (item.id || item._id) === targetId ? res.data : item));
      broadcastLocalComplaintUpdate({ type: 'updated', source: 'admin', complaintId: targetId, complaint: res.data });
      if (complaint.userId && complaint.userId !== 'anonymous') {
        try {
          await updateUserReputation(complaint.userId, 'rejected');
        } catch {}
      }
      toast.success(tr('Complaint rejected'));
      fetchComplaints();
    } catch (err) {
      toast.error(tr('Failed to reject complaint'));
    }
  };

  const handleSendEmail = async (complaint) => {
    let targetEmail = complaint.userEmail;
    if (!targetEmail) {
      targetEmail = window.prompt(tr("No user email is associated with this complaint. Please enter an email address to send the resolution to:"));
      if (!targetEmail) return;
    } else {
      if (!window.confirm(tr(`Send resolution email to ${targetEmail}?`))) return;
    }
    
    toast.loading(tr('Sending email...'), { id: 'email-toast' });
    try {
      await sendComplaintEmail(complaint.id || complaint._id, { emailType: 'resolved', targetEmail });
      toast.success(tr(`Email sent successfully to ${targetEmail}!`), { id: 'email-toast' });
    } catch (err) {
      toast.error(tr('Failed to send email'), { id: 'email-toast' });
    }
  };

  const downloadPDF = (complaint) => {
    setPrintingComplaint(complaint);
    toast.loading(tr('Generating PDF...'), { id: 'pdf-toast' });
    
    setTimeout(() => {
      const element = pdfRef.current;
      const opt = {
        margin:       10,
        filename:     `Complaint_${complaint.id || complaint._id}.pdf`,
        image:        { type: 'jpeg', quality: 0.98 },
        html2canvas:  { scale: 2, useCORS: true },
        jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
      };
      
      html2pdf().from(element).set(opt).save().then(() => {
        toast.success(tr('PDF Downloaded!'), { id: 'pdf-toast' });
        setPrintingComplaint(null);
      }).catch(err => {
        toast.error(tr('Failed to generate PDF'), { id: 'pdf-toast' });
        setPrintingComplaint(null);
      });
    }, 1000);
  };

  // --- Bulk Selection & Operations ---
  const toggleSelectAll = () => {
    const next = new Set(selectedIds);
    if (allFilteredSelected) {
      filteredComplaints.forEach(c => next.delete(c.id || c._id));
    } else {
      filteredComplaints.forEach(c => next.add(c.id || c._id));
    }
    setSelectedIds(next);
  };

  const toggleSelectOne = (id) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const handleBulkStatusChange = async (newStatus) => {
    if (selectedIds.size === 0) return;
    if (!window.confirm(tr(`Update ${selectedIds.size} complaints to "${newStatus}"?`))) return;

    setBulkActionRunning(true);
    toast.loading(tr(`Updating ${selectedIds.size} complaints...`), { id: 'bulk-toast' });
    try {
      const ids = Array.from(selectedIds);
      await Promise.all(ids.map(id => updateComplaint(id, { status: newStatus })));
      toast.success(tr(`Successfully updated ${ids.length} complaints to ${newStatus}`), { id: 'bulk-toast' });
      setSelectedIds(new Set());
      fetchComplaints();
    } catch (err) {
      toast.error(tr('Failed to update some complaints'), { id: 'bulk-toast' });
    } finally {
      setBulkActionRunning(false);
    }
  };

  // --- Export to CSV ---
  const exportToCSV = (complaintList = complaints) => {
    if (!complaintList || complaintList.length === 0) {
      toast.error(tr('No complaints to export'));
      return;
    }
    const headers = ['Complaint ID', 'Problem Type', 'Severity', 'Status', 'Verification', 'Department', 'Reporter Email', 'Created Date', 'Address'];
    const rows = complaintList.map(c => [
      formatComplaintId(c),
      `"${(c.problemType || '').replace(/"/g, '""')}"`,
      normalizeComplaintSeverity(c.severity),
      normalizeComplaintStatus(c.status),
      c.verificationStatus || 'Pending',
      `"${(c.department || getDepartment(c.problemType)).replace(/"/g, '""')}"`,
      c.userEmail || 'Anonymous',
      new Date(c.createdAt).toLocaleDateString(),
      `"${(c.locationAddress || '').replace(/"/g, '""')}"`
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Civic_Complaints_Report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(tr(`Exported ${complaintList.length} complaints to CSV 📊`));
  };

  // --- Users Actions ---
  const handlePromote = async (uid, name) => {
    if (!window.confirm(tr(`Promote ${name} to Admin?`))) return;
    try { await promoteUser(uid); toast.success(tr(`${name} is now an Admin`)); fetchUsersData(); } catch (err) { toast.error(tr("Failed")); }
  };
  const handleDemote = async (uid, name) => {
    if (uid === userData?.uid) return toast.error(tr("You cannot demote yourself."));
    if (!window.confirm(tr(`Demote Admin ${name} to Citizen?`))) return;
    try { await demoteUser(uid); toast.success(tr(`${name} is now a Citizen`)); fetchUsersData(); } catch (err) { toast.error(tr("Failed")); }
  };
  const handleApproveRequest = async (uid, name) => {
    try { await approveAdminRequest(uid); toast.success(tr(`${name}'s request approved`)); fetchUsersData(); } catch (err) { toast.error(tr('Failed')); }
  };
  const handleRejectRequest = async (uid, name) => {
    try { await rejectAdminRequest(uid); toast.success(tr(`${name}'s request rejected`)); fetchUsersData(); } catch (err) { toast.error(tr('Failed')); }
  };

  const handleAdjustReputation = async (uid, action) => {
    try {
      await updateUserReputation(uid, action);
      toast.success(tr(`Reputation adjusted (${action})`));
      fetchUsersData();
    } catch (err) {
      toast.error(tr('Failed to adjust reputation'));
    }
  };

  // --- Analytics Data Prep ---
  const statusCounts = [
    { name: 'Pending', value: complaints.filter(c => ['Pending', 'Approved'].includes(normalizeComplaintStatus(c.status))).length },
    { name: 'In Progress', value: complaints.filter(c => ['In Progress', 'Assigned'].includes(normalizeComplaintStatus(c.status))).length },
    { name: 'Resolved', value: complaints.filter(c => normalizeComplaintStatus(c.status) === 'Resolved').length },
  ];

  const priorityCounts = [
    { name: 'High', value: complaints.filter(c => normalizeComplaintSeverity(c.severity) === 'High').length, color: '#EF4444' },
    { name: 'Medium', value: complaints.filter(c => normalizeComplaintSeverity(c.severity) === 'Medium').length, color: '#F97316' },
    { name: 'Low', value: complaints.filter(c => normalizeComplaintSeverity(c.severity) === 'Low').length, color: '#10B981' },
  ];

  const flaggedComplaints = complaints.filter(c => 
    c.spamStatus === 'flagged' || c.verificationStatus === 'Suspicious'
  );

  const spamComplaints = complaints.filter(c => 
    c.spamStatus === 'spam' || c.verificationStatus === 'Spam'
  );

  const resolvedRate = complaints.length > 0 
    ? Math.round((statusCounts[2].value / complaints.length) * 100) 
    : 0;

  // SLA Aging check: Tickets open for more than 48 hours (excluding Resolved/Rejected)
  const now = new Date().getTime();
  const agingComplaints = complaints.filter(c => {
    const normStatus = normalizeComplaintStatus(c.status);
    if (normStatus === 'Resolved' || normStatus === 'Rejected') return false;
    const createdTime = new Date(c.createdAt).getTime();
    return (now - createdTime) > (48 * 3600 * 1000);
  });

  // Department Aggregations
  const departmentStats = useMemo(() => {
    const map = {};
    complaints.forEach(c => {
      const dept = c.department || getDepartment(c.problemType);
      const normStatus = normalizeComplaintStatus(c.status);
      const normSeverity = normalizeComplaintSeverity(c.severity);
      if (!map[dept]) {
        map[dept] = { total: 0, pending: 0, inProgress: 0, resolved: 0, high: 0 };
      }
      map[dept].total += 1;
      if (normStatus === 'Pending' || normStatus === 'Approved') map[dept].pending += 1;
      if (normStatus === 'In Progress' || normStatus === 'Assigned') map[dept].inProgress += 1;
      if (normStatus === 'Resolved') map[dept].resolved += 1;
      if (normSeverity === 'High') map[dept].high += 1;
    });

    return Object.entries(map).map(([name, data]) => ({
      name,
      ...data,
      rate: data.total > 0 ? Math.round((data.resolved / data.total) * 100) : 0,
      meta: DEPT_META[name] || DEPT_META['General Municipal Department'],
    })).sort((a, b) => b.total - a.total);
  }, [complaints]);

  // Chronological Audit Log of all actions across complaints
  const auditLogs = useMemo(() => {
    const events = [];
    complaints.forEach(c => {
      const ticketId = formatComplaintId(c);
      // Timeline events
      if (Array.isArray(c.timeline)) {
        c.timeline.forEach(t => {
          const entryStatus = normalizeComplaintStatus(t.status);
          events.push({
            id: `${c.id || c._id}-${t.timestamp || Math.random()}`,
            complaintId: c.id || c._id,
            ticketCode: `#${ticketId}`,
            type: entryStatus === 'Resolved' ? 'resolve' : ['In Progress', 'Assigned'].includes(entryStatus) ? 'progress' : 'status',
            title: `Ticket #${ticketId} status updated to ${t.status || 'Updated'}`,
            details: t.message || t.remarks || t.remark || 'Status lifecycle step logged',
            timestamp: t.timestamp ? new Date(t.timestamp) : new Date(c.createdAt),
            user: t.updatedBy || t.author || 'System Operator',
          });
        });
      }

      // Flagged event
      if (c.spamStatus === 'flagged' || c.verificationStatus === 'Suspicious') {
        events.push({
          id: `flag-${c.id || c._id}`,
          complaintId: c.id || c._id,
          ticketCode: `#${ticketId}`,
          type: 'flag',
          title: `AI Flagged Ticket #${ticketId}`,
          details: c.flagReason || 'Anomaly detected during verification check',
          timestamp: new Date(c.createdAt),
          user: 'AI Guard System',
        });
      }

      // Resolution with proof
      if (normalizeComplaintStatus(c.status) === 'Resolved' && c.afterImageUrl) {
        events.push({
          id: `resolved-proof-${c.id || c._id}`,
          complaintId: c.id || c._id,
          ticketCode: `#${ticketId}`,
          type: 'proof',
          title: `Photographic Evidence Attached for #${ticketId}`,
          details: 'Ground resolution verified and uploaded to permanent registry',
          timestamp: new Date(c.updatedAt || c.createdAt),
          user: 'Field Authority Officer',
        });
      }
    });

    return events.sort((a, b) => b.timestamp - a.timestamp);
  }, [complaints]);

  // Filter complaints
  const filteredComplaints = complaints.filter(c => {
    const resolvedDept = c.department || getDepartment(c.problemType);
    const normStatus = normalizeComplaintStatus(c.status);
    const normSeverity = normalizeComplaintSeverity(c.severity);
    const matchesSearch = matchesComplaintSearch(
      { ...c, department: resolvedDept },
      searchQuery,
      { includeEmail: true }
    );
    const matchesStatus = filterStatus === 'All' || normStatus === filterStatus;
    const matchesSeverity = filterSeverity === 'All' || normSeverity === filterSeverity;
    const matchesDept = filterDepartment === 'All' || resolvedDept === filterDepartment;
    return matchesSearch && matchesStatus && matchesSeverity && matchesDept;
  });

  const hasActiveComplaintFilters = Boolean(
    searchQuery.trim() ||
    filterStatus !== 'All' ||
    filterSeverity !== 'All' ||
    filterDepartment !== 'All'
  );

  const resetComplaintFilters = () => {
    setSearchQuery('');
    setFilterStatus('All');
    setFilterSeverity('All');
    setFilterDepartment('All');
  };

  const allFilteredSelected =
    filteredComplaints.length > 0 &&
    filteredComplaints.every(c => selectedIds.has(c.id || c._id));

  // Filter users
  const filteredUsers = users.filter(u => {
    const nameStr = String(u.name || '').toLowerCase();
    const emailStr = String(u.email || '').toLowerCase();
    const searchLower = userSearchQuery.toLowerCase();
    return nameStr.includes(searchLower) || emailStr.includes(searchLower);
  });

  // Filter workers
  const filteredWorkers = workers.filter(w => {
    const nameStr = String(w.name || '').toLowerCase();
    const phoneStr = String(w.phone || '');
    const emailStr = String(w.email || '').toLowerCase();
    const cityStr = String(w.city || '').toLowerCase();
    const query = workerSearchQuery.toLowerCase();
    const matchesSearch = !query || nameStr.includes(query) || phoneStr.includes(query) || emailStr.includes(query) || cityStr.includes(query);
    const matchesDept = workerFilterDept === 'All' || normalizeWorkerDepartment(w.department) === workerFilterDept;
    return matchesSearch && matchesDept;
  });

  // Filter audit logs
  const filteredAuditLogs = auditLogs.filter(log => {
    const matchesType = auditFilter === 'All' || log.type === auditFilter;
    const query = auditSearchQuery.trim().toLowerCase().replace(/^#+/, '').trim();
    const ticketNormalized = log.ticketCode.toLowerCase().replace(/^#+/, '');
    const rawIdNormalized = String(log.complaintId || '').toLowerCase();
    const matchesQuery =
      !query ||
      ticketNormalized.includes(query) ||
      rawIdNormalized.includes(query) ||
      log.title.toLowerCase().includes(query) ||
      log.details.toLowerCase().includes(query);
    return matchesType && matchesQuery;
  });

  const mapComplaints = useMemo(
    () => complaints.filter(c => !mapHighPriorityOnly || normalizeComplaintSeverity(c.severity) === 'High'),
    [complaints, mapHighPriorityOnly]
  );

  const adminHotspot = useMemo(() => getHotspotCluster(mapComplaints), [mapComplaints]);
  const adminMapCoordsKey = useMemo(
    () =>
      mapComplaints
        .map((c) => {
          const coords = getComplaintCoords(c);
          return `${c._id || c.id || ''}:${coords ? `${coords.lat},${coords.lng}` : ''}`;
        })
        .join('|'),
    [mapComplaints]
  );

  useEffect(() => {
    if (adminMapInstance && mapComplaints.length > 0) {
      focusMapOnHotspot(adminMapInstance, mapComplaints);
    }
  }, [adminMapInstance, adminMapCoordsKey, mapComplaints]);

  if (loadingComplaints) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center pt-8 text-[#0F172A]">
        <div className="relative">
          <div className="w-16 h-16 rounded-2xl bg-[#0284C7]/10 border border-[#BAE6FD] flex items-center justify-center animate-pulse">
            <ShieldCheck className="w-8 h-8 text-[#0284C7]" />
          </div>
        </div>
        <p className="text-sm font-semibold text-[#64748B] mt-4">
          Loading Administration Console...
        </p>
      </div>
    );
  }

  const SidebarItem = ({ id, icon: Icon, label, badge = null, badgeVariant = 'default' }) => {
    const isActive = activeTab === id;
    return (
      <button
        onClick={() => setActiveTab(id)}
        className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all font-semibold text-xs cursor-pointer group ${
          isActive 
            ? 'bg-[#0284C7] text-white shadow-sm' 
            : 'text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9]'
        }`}
      >
        <div className="flex items-center space-x-3">
          <Icon className={`w-4 h-4 transition-transform group-hover:scale-110 ${isActive ? 'text-white' : 'text-[#64748B]'}`} />
          <span>{label}</span>
        </div>
        {badge !== null && badge > 0 && (
          <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
            isActive 
              ? 'bg-white/25 text-white' 
              : badgeVariant === 'danger' 
                ? 'bg-[#FFF1F2] text-[#E11D48] border border-[#FECDD3]' 
                : 'bg-[#F0F9FF] text-[#0284C7] border border-[#BAE6FD]'
          }`}>
            {badge}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#334155] pt-4 sm:pt-6 px-3 sm:px-6 lg:px-8 max-w-[1520px] mx-auto pb-16 flex flex-col md:flex-row gap-6 relative">
      
      {/* Hidden Print Container for PDF */}
      <div style={{ position: 'absolute', left: '-9999px', top: 0 }}>
        {printingComplaint && <PDFReport ref={pdfRef} complaint={printingComplaint} />}
      </div>

      {/* Modern SaaS Sidebar */}
      <aside className="w-full md:w-64 shrink-0 bg-white p-4 h-fit sticky md:top-20 rounded-2xl border border-[#E2E8F0] shadow-xs flex flex-col space-y-4">
        <div>
          {/* Header */}
          <div className="pb-3 mb-2.5 border-b border-[#E2E8F0] flex items-center justify-between px-2">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-xl bg-[#F0F9FF] border border-[#BAE6FD] flex items-center justify-center text-[#0284C7] shadow-xs">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-bold text-[#0F172A] text-sm leading-tight">Admin System</h2>
                <div className="flex items-center space-x-1.5 mt-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-[10px] font-semibold text-[#64748B]">v2.4 Live</span>
                </div>
              </div>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1">
            <SidebarItem id="dashboard" icon={BarChart3} label="Dashboard" />
            <SidebarItem id="complaints" icon={AlertTriangle} label="Complaints" badge={complaints.length} />
            <SidebarItem id="departments" icon={Building2} label="Departments" badge={departmentStats.length} />
            <SidebarItem id="workers" icon={HardHat} label="Field Workers" badge={workers.length} />
            <SidebarItem id="flagged" icon={Shield} label="Flagged Queue" badge={flaggedComplaints.length + spamComplaints.length} badgeVariant="danger" />
            <SidebarItem id="map" icon={Map} label="Map Clustering" />
            <SidebarItem id="users" icon={Users} label="Access & Roles" badge={adminRequests.length} badgeVariant="danger" />
            <SidebarItem id="audit" icon={History} label="Audit Activity" />
          </nav>
        </div>

        {/* Bottom SLA & Resolution Cards - seated right below Audit Activity */}
        <div className="pt-3 border-t border-[#E2E8F0] px-1 hidden md:block space-y-2.5">
          {agingComplaints.length > 0 && (
            <div className="bg-[#FFF1F2] rounded-xl p-2.5 border border-[#FECDD3] flex items-center space-x-2">
              <AlertOctagon className="w-4 h-4 text-[#E11D48] shrink-0" />
              <div className="min-w-0">
                <p className="text-[10px] font-bold text-[#9F1239] uppercase leading-tight">SLA Warning</p>
                <p className="text-[11px] text-[#E11D48] font-semibold truncate">{tr(`${agingComplaints.length} tickets > 48h aging`)}</p>
              </div>
            </div>
          )}

          <div className="bg-[#F8FAFC] rounded-xl p-3 border border-[#E2E8F0]">
            <p className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider">Resolution Rate</p>
            <div className="flex items-baseline justify-between mt-1">
              <span className="text-lg font-extrabold text-[#0F172A]">{resolvedRate}%</span>
              <span className="text-xs font-semibold text-emerald-600">
                {statusCounts[2].value} / {complaints.length}
              </span>
            </div>
            <div className="w-full bg-[#E2E8F0] h-1.5 rounded-full mt-2 overflow-hidden">
              <div 
                className="bg-[#16A34A] h-full rounded-full transition-all duration-500"
                style={{ width: `${resolvedRate}%` }}
              />
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 space-y-6 overflow-hidden">
          {/* TAB 1: DASHBOARD */}
          {activeTab === 'dashboard' && (
            <motion.div 
              key="dashboard" 
              initial={{ opacity: 0, y: 10 }} 
              animate={{ opacity: 1, y: 0 }} 
              exit={{ opacity: 0, y: -10 }} 
              className="space-y-6"
            >
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-xs">
                <div>
                  <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">Analytics Overview</h1>
                  <p className="text-sm text-[#64748B] mt-0.5">Live operational telemetry, status distribution, and priority metrics</p>
                </div>
                <div className="flex items-center gap-3">
                  <button 
                    onClick={() => exportToCSV(complaints)}
                    className="flex items-center space-x-2 px-3.5 py-2 bg-[#F8FAFC] hover:bg-[#F1F5F9] text-[#334155] border border-[#E2E8F0] rounded-xl text-xs font-semibold transition-colors cursor-pointer shadow-2xs"
                  >
                    <DownloadCloud className="w-3.5 h-3.5 text-[#0284C7]" />
                    <span>Export CSV</span>
                  </button>
                  <button 
                    onClick={() => fetchComplaints(true)}
                    disabled={isRefreshing}
                    className="flex items-center space-x-2 px-3.5 py-2 bg-[#F8FAFC] hover:bg-[#F1F5F9] text-[#334155] border border-[#E2E8F0] rounded-xl text-xs font-semibold transition-colors cursor-pointer shadow-2xs"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                  <button 
                    onClick={() => setActiveTab('complaints')}
                    className="flex items-center space-x-2 px-4 py-2 bg-[#0284C7] hover:bg-[#0369A1] text-white rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                  >
                    <span>Manage Issues</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              
              {/* Stat Cards Grid (6 KPI Metrics) */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                <StatCard 
                  value={complaints.length} 
                  label="Total Issues" 
                  subtext="All logged reports"
                  icon={Activity} 
                  variant="blue" 
                  delay={0} 
                />
                <StatCard 
                  value={statusCounts[0].value} 
                  label="Pending" 
                  subtext="Awaiting review"
                  icon={Clock} 
                  variant="amber" 
                  trend={statusCounts[0].value > 0 ? `${statusCounts[0].value} open` : 'None'}
                  delay={0.05} 
                />
                <StatCard 
                  value={statusCounts[1].value} 
                  label="In Progress" 
                  subtext="Active mitigation"
                  icon={TrendingUp} 
                  variant="indigo" 
                  delay={0.1} 
                />
                <StatCard 
                  value={statusCounts[2].value} 
                  label="Resolved" 
                  subtext="Completed tickets"
                  icon={CheckCircle2} 
                  variant="emerald" 
                  trend={`${resolvedRate}% rate`}
                  delay={0.15} 
                />
                <StatCard 
                  value={flaggedComplaints.length} 
                  label="Flagged" 
                  subtext="AI anomalies"
                  icon={AlertTriangle} 
                  variant="rose" 
                  trend={flaggedComplaints.length > 0 ? 'Action needed' : 'Clean'}
                  delay={0.2} 
                />
                <StatCard 
                  value={spamComplaints.length} 
                  label="Spam / Rejected" 
                  subtext="Filtered complaints"
                  icon={Shield} 
                  variant="purple" 
                  delay={0.25} 
                />
              </div>

              {/* Charts Section */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                
                {/* Donut Chart: Status Distribution */}
                <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="text-base font-bold text-[#0F172A]">Complaints by Status</h3>
                      <p className="text-xs text-[#64748B]">Operational lifecycle breakdown</p>
                    </div>
                    <span className="text-xs font-semibold px-2.5 py-1 bg-[#F0F9FF] text-[#0284C7] rounded-full border border-[#BAE6FD]">
                      {tr(`${complaints.length} Total`)}
                    </span>
                  </div>
                  
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height={256} minWidth={0}>
                      <PieChart>
                        <Pie
                          data={statusCounts}
                          cx="50%" 
                          cy="50%"
                          innerRadius={65}
                          outerRadius={90}
                          paddingAngle={4}
                          dataKey="value"
                          stroke="#FFFFFF"
                          strokeWidth={2}
                        >
                          {statusCounts.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={STATUS_COLORS[entry.name]} />
                          ))}
                        </Pie>
                        <RechartsTooltip 
                          formatter={(value, name) => [value, tr(name)]}
                          contentStyle={{ 
                            backgroundColor: '#FFFFFF', 
                            border: '1px solid #E2E8F0', 
                            borderRadius: '12px', 
                            boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                            fontSize: '12px',
                            fontWeight: 600,
                            color: '#0F172A'
                          }} 
                        />
                        <Legend 
                          verticalAlign="bottom" 
                          iconType="circle"
                          wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  {/* Summary Pills */}
                  <div className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-[#F1F5F9]">
                    <div className="text-center p-2 rounded-xl bg-[#FFFBEB] border border-[#FDE68A]">
                      <p className="text-[11px] font-semibold text-[#D97706]">Pending</p>
                      <p className="text-lg font-bold text-[#92400E]">{statusCounts[0].value}</p>
                    </div>
                    <div className="text-center p-2 rounded-xl bg-[#F0F9FF] border border-[#BAE6FD]">
                      <p className="text-[11px] font-semibold text-[#0284C7]">In Progress</p>
                      <p className="text-lg font-bold text-[#0369A1]">{statusCounts[1].value}</p>
                    </div>
                    <div className="text-center p-2 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0]">
                      <p className="text-[11px] font-semibold text-[#16A34A]">Resolved</p>
                      <p className="text-lg font-bold text-[#166534]">{statusCounts[2].value}</p>
                    </div>
                  </div>
                </div>

                {/* Bar Chart: Priority Distribution */}
                <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="text-base font-bold text-[#0F172A]">Priority Distribution</h3>
                      <p className="text-xs text-[#64748B]">Triage breakdown by urgency</p>
                    </div>
                    <span className="text-xs font-semibold px-2.5 py-1 bg-[#FFF1F2] text-[#E11D48] rounded-full border border-[#FECDD3]">
                      {tr(`${priorityCounts[0].value} High Urgency`)}
                    </span>
                  </div>

                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height={256} minWidth={0}>
                      <BarChart data={priorityCounts} barSize={36}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                        <XAxis 
                          dataKey="name" 
                          tickFormatter={tr}
                          stroke="#94A3B8" 
                          tick={{ fontSize: 12, fontWeight: 600, fill: '#64748B' }} 
                        />
                        <YAxis 
                          stroke="#94A3B8" 
                          tick={{ fontSize: 12, fill: '#64748B' }} 
                          allowDecimals={false} 
                        />
                        <RechartsTooltip 
                          cursor={{ fill: '#F8FAFC' }}
                          labelFormatter={tr}
                          formatter={(value, name) => [value, tr(name === 'value' ? 'Complaints' : name)]}
                          contentStyle={{ 
                            backgroundColor: '#FFFFFF', 
                            border: '1px solid #E2E8F0', 
                            borderRadius: '12px', 
                            boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                            fontSize: '12px',
                            fontWeight: 600,
                            color: '#0F172A'
                          }} 
                        />
                        <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                          {priorityCounts.map((entry, index) => (
                            <Cell key={`bar-${index}`} fill={PRIORITY_COLORS[entry.name]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  {/* Summary Pills */}
                  <div className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-[#F1F5F9]">
                    <div className="text-center p-2 rounded-xl bg-[#FFF1F2] border border-[#FECDD3]">
                      <p className="text-[11px] font-semibold text-[#E11D48]">High</p>
                      <p className="text-lg font-bold text-[#9F1239]">{priorityCounts[0].value}</p>
                    </div>
                    <div className="text-center p-2 rounded-xl bg-[#FFF7ED] border border-[#FFEDD5]">
                      <p className="text-[11px] font-semibold text-[#EA580C]">Medium</p>
                      <p className="text-lg font-bold text-[#9A3412]">{priorityCounts[1].value}</p>
                    </div>
                    <div className="text-center p-2 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0]">
                      <p className="text-[11px] font-semibold text-[#059669]">Low</p>
                      <p className="text-lg font-bold text-[#065F46]">{priorityCounts[2].value}</p>
                    </div>
                  </div>
                </div>

              </div>
            </motion.div>
          )}

          {/* TAB 2: COMPLAINTS MODERATION TABLE WITH BULK ACTIONS */}
          {activeTab === 'complaints' && (
            <motion.div 
              key="complaints" 
              initial={{ opacity: 0, y: 10 }} 
              animate={{ opacity: 1, y: 0 }} 
              exit={{ opacity: 0, y: -10 }} 
              className="space-y-6"
            >
              {/* Header & Filter Card */}
              <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-xs space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-bold text-[#0F172A]">Complaint Moderation Center</h2>
                    <p className="text-xs text-[#64748B]">Review incoming citizen reports, adjust resolution states, dispatch notifications, and bulk triage</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#64748B]">
                    {/* Card / List View Switcher */}
                    <div className="inline-flex items-center bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-0.5">
                      <button
                        type="button"
                        onClick={() => setComplaintsViewMode('grid')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                          complaintsViewMode === 'grid'
                            ? 'bg-white text-[#0284C7] shadow-2xs border border-[#E2E8F0]'
                            : 'text-[#64748B] hover:text-[#0F172A]'
                        }`}
                        title="Card View"
                      >
                        <LayoutGrid className="w-3.5 h-3.5" />
                        <span>Cards</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setComplaintsViewMode('list')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                          complaintsViewMode === 'list'
                            ? 'bg-white text-[#0284C7] shadow-2xs border border-[#E2E8F0]'
                            : 'text-[#64748B] hover:text-[#0F172A]'
                        }`}
                        title="List View"
                      >
                        <List className="w-3.5 h-3.5" />
                        <span>List</span>
                      </button>
                    </div>
                    {hasActiveComplaintFilters && (
                      <button
                        type="button"
                        onClick={resetComplaintFilters}
                        className="flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-[#FFF1F2] text-[#E11D48] border border-[#FECDD3] hover:bg-[#FFE4E6] transition cursor-pointer"
                        title="Reset all filters"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Reset Filters</span>
                      </button>
                    )}
                    <button
                      onClick={() => exportToCSV(filteredComplaints)}
                      className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-[#F0F9FF] text-[#0284C7] border border-[#BAE6FD] hover:bg-[#E0F2FE] transition cursor-pointer"
                      title="Export current view to CSV"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export CSV</span>
                    </button>
                    <span className="px-3 py-1.5 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0]">
                      {tr(`${filteredComplaints.length} of ${complaints.length} issues`)}
                    </span>
                  </div>
                </div>

                {/* Search & Filter Toolbar */}
                <div className="flex flex-col gap-3 pt-3 border-t border-[#F1F5F9]">
                  {/* Search Input */}
                  <div className="relative w-full">
                    <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input 
                      type="text"
                      placeholder="Search ID, Category, User, or Department..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl pl-10 pr-8 py-2 text-xs text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:bg-white focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20 transition-all"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear search"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#0F172A] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Filter Pills */}
                  <div className="flex flex-wrap items-center gap-2 w-full">
                    <Filter className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                    <span className="text-xs text-[#64748B] font-medium shrink-0">Status:</span>
                    {['All', 'Pending', 'Approved', 'Assigned', 'In Progress', 'Resolved', 'Rejected'].map((filter) => (
                      <button
                        key={filter}
                        onClick={() => setFilterStatus(filter)}
                        className={`px-3 py-1.5 text-xs rounded-xl font-semibold transition-all cursor-pointer whitespace-nowrap ${
                          filterStatus === filter 
                            ? 'bg-[#0284C7] text-white shadow-xs' 
                            : 'bg-[#F8FAFC] text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] border border-[#E2E8F0]'
                        }`}
                      >
                        {filter}
                      </button>
                    ))}
                    <div className="h-4 w-[1px] bg-[#E2E8F0] mx-1 shrink-0" />
                    <span className="text-xs text-[#64748B] font-medium shrink-0">Severity:</span>
                    {['All', 'High', 'Medium', 'Low'].map((sev) => (
                      <button
                        key={sev}
                        onClick={() => setFilterSeverity(sev)}
                        className={`px-2.5 py-1 text-xs rounded-lg font-semibold transition-all cursor-pointer whitespace-nowrap ${
                          filterSeverity === sev 
                            ? 'bg-[#0F172A] text-white' 
                            : 'bg-[#F8FAFC] text-[#64748B] hover:text-[#0F172A] border border-[#E2E8F0]'
                        }`}
                      >
                        {sev}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Department Secondary Filter Bar */}
                {departmentStats.length > 0 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto pt-2 border-t border-[#F8FAFC]">
                    <span className="text-[11px] font-bold text-[#64748B] shrink-0 mr-1">Dept:</span>
                    <button
                      onClick={() => setFilterDepartment('All')}
                      className={`px-2.5 py-1 text-[11px] rounded-lg font-semibold shrink-0 cursor-pointer transition ${
                        filterDepartment === 'All' 
                          ? 'bg-[#0F172A] text-white' 
                          : 'bg-[#F1F5F9] text-[#64748B] hover:bg-[#E2E8F0]'
                      }`}
                    >
                      All Departments
                    </button>
                    {departmentStats.map((d) => (
                      <button
                        key={d.name}
                        onClick={() => setFilterDepartment(d.name)}
                        className={`px-2.5 py-1 text-[11px] rounded-lg font-semibold shrink-0 cursor-pointer transition flex items-center space-x-1 ${
                          filterDepartment === d.name 
                            ? 'bg-[#0284C7] text-white' 
                            : 'bg-[#F1F5F9] text-[#64748B] hover:bg-[#E2E8F0]'
                        }`}
                      >
                        <span>{d.meta.icon}</span>
                        <span>{d.name.replace(' Department', '')}</span>
                        <span className="ml-1 opacity-75">({d.total})</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Selection Header Bar */}
              {filteredComplaints.length > 0 && (
                <div className="bg-white px-5 py-3 rounded-2xl border border-[#E2E8F0] shadow-xs flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={toggleSelectAll}
                    className="inline-flex items-center gap-2.5 font-semibold text-[#475569] hover:text-[#0F172A] cursor-pointer"
                  >
                    {allFilteredSelected ? (
                      <CheckSquare className="w-4 h-4 text-[#0284C7]" />
                    ) : (
                      <Square className="w-4 h-4 text-[#94A3B8]" />
                    )}
                    <span>
                      {allFilteredSelected
                        ? `Deselect all visible (${filteredComplaints.length})`
                        : `Select all visible (${filteredComplaints.length})`}
                    </span>
                  </button>
                  {selectedIds.size > 0 && (
                    <span className="text-[11px] font-bold text-[#0284C7] bg-[#F0F9FF] border border-[#BAE6FD] px-2.5 py-0.5 rounded-full">
                      {selectedIds.size} selected
                    </span>
                  )}
                </div>
              )}

              {/* Empty State */}
              {filteredComplaints.length === 0 ? (
                <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs p-12 text-center text-[#94A3B8]">
                  <AlertCircle className="w-8 h-8 text-[#94A3B8] mx-auto mb-2 opacity-50" />
                  <p className="font-semibold text-sm text-[#0F172A]">No complaints match your criteria</p>
                  <p className="text-xs text-[#64748B] mt-0.5">Try adjusting your search query or status filter.</p>
                  {hasActiveComplaintFilters && (
                    <button
                      type="button"
                      onClick={resetComplaintFilters}
                      className="mt-3 px-3.5 py-1.5 rounded-xl bg-[#F0F9FF] text-[#0284C7] border border-[#BAE6FD] hover:bg-[#E0F2FE] text-xs font-semibold transition cursor-pointer"
                    >
                      Reset All Filters
                    </button>
                  )}
                </div>
              ) : complaintsViewMode === 'grid' ? (
                /* CARD GRID VIEW */
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {filteredComplaints.map((c) => {
                    const complaintId = c.id || c._id;
                    const isSelected = selectedIds.has(complaintId);
                    const normStatus = normalizeComplaintStatus(c.status);
                    const normSeverity = normalizeComplaintSeverity(c.severity);
                    const isAging = !['Resolved', 'Rejected'].includes(normStatus) && (now - new Date(c.createdAt).getTime()) > (48 * 3600 * 1000);
                    const isFlagged = c.spamStatus === 'flagged' || c.verificationStatus === 'Suspicious';
                    const addressText = c.locationAddress || c.location?.address || [c.area, c.city].filter(Boolean).join(', ') || 'Location recorded';

                    return (
                      <div
                        key={complaintId}
                        onClick={() => navigate(`/details/${complaintId}`)}
                        className={`bg-white rounded-2xl border shadow-xs hover:shadow-md transition-all overflow-hidden flex flex-col cursor-pointer group ${
                          isSelected ? 'border-[#0284C7] ring-2 ring-[#BAE6FD]' : 'border-[#E2E8F0] hover:border-[#BAE6FD]'
                        }`}
                      >
                        {/* Image Header */}
                        <div className="relative h-44 bg-[#F8FAFC] border-b border-[#F1F5F9] overflow-hidden shrink-0">
                          {c.imageUrl ? (
                            <img
                              src={c.imageUrl}
                              alt={c.problemType || 'Issue'}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                              crossOrigin="anonymous"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[#94A3B8]">
                              <ImageIcon className="w-8 h-8 opacity-60" />
                            </div>
                          )}

                          {/* Top-Left Checkbox */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleSelectOne(complaintId);
                            }}
                            className="absolute top-3 left-3 p-1.5 rounded-lg bg-white/95 backdrop-blur border border-[#E2E8F0] shadow-xs text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                            title={isSelected ? 'Deselect' : 'Select'}
                          >
                            {isSelected ? (
                              <CheckSquare className="w-4 h-4 text-[#0284C7]" />
                            ) : (
                              <Square className="w-4 h-4" />
                            )}
                          </button>

                          {/* Top-Right Severity & Flags */}
                          <div className="absolute top-3 right-3 flex items-center gap-1.5">
                            {isAging && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-600/95 text-white font-bold shadow-xs" title="Ticket unresolved over 48 hours">
                                &gt;48h
                              </span>
                            )}
                            {isFlagged && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/95 text-white font-bold shadow-xs" title={c.flagReason || 'In Flagged Queue'}>
                                FLAGGED
                              </span>
                            )}
                            <span className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold shadow-xs ${
                              normSeverity === 'High'
                                ? 'bg-[#FFF1F2] text-[#E11D48] border border-[#FECDD3]'
                                : normSeverity === 'Medium'
                                  ? 'bg-[#FFF7ED] text-[#EA580C] border border-[#FFEDD5]'
                                  : 'bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]'
                            }`}>
                              {normSeverity}
                            </span>
                          </div>

                          {/* Bottom-Left ID Copy Pill */}
                          <button
                            type="button"
                            onClick={async (e) => {
                              e.stopPropagation();
                              const shortId = '#' + formatComplaintId(c);
                              const ok = await copyToClipboard(shortId);
                              if (ok) {
                                setCopiedId(complaintId);
                                toast.success(`Copied ${shortId}`);
                                setTimeout(() => setCopiedId(null), 2000);
                              } else {
                                toast.error('Failed to copy Complaint ID');
                              }
                            }}
                            className="absolute bottom-3 left-3 inline-flex items-center gap-1 font-mono text-[10px] font-bold bg-white/95 backdrop-blur hover:bg-white px-2 py-1 rounded-lg text-[#334155] border border-[#E2E8F0] shadow-xs transition-colors cursor-pointer"
                            title="Copy ID"
                          >
                            <span>#{formatComplaintId(c)}</span>
                            {copiedId === complaintId ? (
                              <Check className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <Copy className="w-3 h-3 text-[#94A3B8]" />
                            )}
                          </button>
                        </div>

                        {/* Card Body */}
                        <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                          <div className="space-y-1.5">
                            <h3 className="font-bold text-sm text-[#0F172A] group-hover:text-[#0284C7] transition-colors truncate">
                              {c.problemType || 'Civic Issue'}
                            </h3>
                            <p className="text-xs text-[#64748B] line-clamp-2 leading-relaxed">
                              {c.description || 'Reported civic issue awaiting inspection.'}
                            </p>
                          </div>

                          <div className="space-y-2.5 pt-2 border-t border-[#F1F5F9]">
                            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-2">
                              <p className="text-[9px] font-bold text-[#64748B] uppercase tracking-wider mb-1">
                                Resolution Lifecycle
                              </p>
                              <StatusTracker status={c.status} size="sm" />
                            </div>

                            <TimeboundTimeline complaint={c} compact />

                            <div className="flex items-start gap-1.5 text-[11px] text-[#475569]">
                              <MapPin className="w-3.5 h-3.5 text-[#0284C7] shrink-0 mt-0.5" />
                              <span className="line-clamp-1">{addressText}</span>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-1">
                              <div className="min-w-0 text-[11px] text-[#64748B]">
                                <div className="flex items-center gap-1 truncate">
                                  <User className="w-3 h-3 text-[#94A3B8] shrink-0" />
                                  <span className="truncate">{c.userEmail || c.userName || 'Anonymous'}</span>
                                </div>
                                <div className="flex items-center gap-1 text-[10px] text-[#94A3B8] mt-0.5">
                                  <Clock className="w-3 h-3 shrink-0" />
                                  <span>{new Date(c.createdAt).toLocaleDateString()}</span>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  navigate(`/details/${complaintId}`);
                                }}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#F0F9FF] text-[#0284C7] border border-[#BAE6FD] hover:bg-[#0284C7] hover:text-white rounded-xl font-semibold text-xs transition-all cursor-pointer shadow-2xs shrink-0"
                                title="View Complaint & All Actions"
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
                /* RICH LIST VIEW (Balanced 3-section row without middle whitespace) */
                <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs divide-y divide-[#F1F5F9] overflow-hidden">
                  {filteredComplaints.map((c) => {
                    const complaintId = c.id || c._id;
                    const isSelected = selectedIds.has(complaintId);
                    const normStatus = normalizeComplaintStatus(c.status);
                    const normSeverity = normalizeComplaintSeverity(c.severity);
                    const isAging = !['Resolved', 'Rejected'].includes(normStatus) && (now - new Date(c.createdAt).getTime()) > (48 * 3600 * 1000);
                    const isFlagged = c.spamStatus === 'flagged' || c.verificationStatus === 'Suspicious';
                    const addressText = c.locationAddress || c.location?.address || [c.area, c.city].filter(Boolean).join(', ') || 'Location recorded';

                    return (
                      <div
                        key={complaintId}
                        onClick={() => navigate(`/details/${complaintId}`)}
                        className={`p-4 sm:px-5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors group cursor-pointer ${
                          isSelected ? 'bg-[#F0F9FF]/50' : 'hover:bg-[#F8FAFC]'
                        }`}
                      >
                        {/* Left: Checkbox + Thumbnail + Title + ID */}
                        <div className="flex items-center gap-3.5 md:w-72 shrink-0 min-w-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleSelectOne(complaintId);
                            }}
                            className="text-[#94A3B8] hover:text-[#0F172A] cursor-pointer shrink-0"
                          >
                            {isSelected ? (
                              <CheckSquare className="w-4 h-4 text-[#0284C7]" />
                            ) : (
                              <Square className="w-4 h-4" />
                            )}
                          </button>

                          {c.imageUrl ? (
                            <img
                              src={c.imageUrl}
                              alt="Issue"
                              className="w-14 h-14 rounded-xl object-cover border border-[#E2E8F0] shadow-2xs shrink-0"
                              crossOrigin="anonymous"
                            />
                          ) : (
                            <div className="w-14 h-14 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center text-[#94A3B8] shrink-0">
                              <ImageIcon className="w-5 h-5" />
                            </div>
                          )}

                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="font-bold text-sm text-[#0F172A] truncate group-hover:text-[#0284C7] transition-colors">
                                {c.problemType || 'Civic Issue'}
                              </p>
                              {isAging && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 font-bold border border-rose-200">
                                  &gt;48h
                                </span>
                              )}
                              {isFlagged && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold border border-amber-300">
                                  FLAGGED
                                </span>
                              )}
                            </div>

                            <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                              <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                                normSeverity === 'High'
                                  ? 'bg-[#FFF1F2] text-[#E11D48] border border-[#FECDD3]'
                                  : normSeverity === 'Medium'
                                    ? 'bg-[#FFF7ED] text-[#EA580C] border border-[#FFEDD5]'
                                    : 'bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]'
                              }`}>
                                {normSeverity}
                              </span>
                              <button
                                type="button"
                                onClick={async (e) => {
                                  e.stopPropagation();
                                  const shortId = '#' + formatComplaintId(c);
                                  const ok = await copyToClipboard(shortId);
                                  if (ok) {
                                    setCopiedId(complaintId);
                                    toast.success(`Copied ${shortId}`);
                                    setTimeout(() => setCopiedId(null), 2000);
                                  } else {
                                    toast.error('Failed to copy Complaint ID');
                                  }
                                }}
                                className="inline-flex items-center gap-1 font-mono text-[10px] bg-[#F1F5F9] hover:bg-[#E2E8F0] px-1.5 py-0.5 rounded text-[#334155] transition-colors cursor-pointer"
                                title="Copy ID"
                              >
                                #{formatComplaintId(c)}
                                {copiedId === complaintId ? (
                                  <Check className="w-2.5 h-2.5 text-emerald-600" />
                                ) : (
                                  <Copy className="w-2.5 h-2.5 text-[#94A3B8]" />
                                )}
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Middle: Description, Location, Reporter & Both Timelines */}
                        <div className="flex-1 min-w-0 space-y-2">
                          <p className="text-xs text-[#475569] line-clamp-1">
                            {c.description || 'Reported civic issue awaiting inspection.'}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#64748B]">
                            <span className="inline-flex items-center gap-1 min-w-0 max-w-xs">
                              <MapPin className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
                              <span className="truncate">{addressText}</span>
                            </span>
                            <span className="inline-flex items-center gap-1 truncate max-w-[200px]">
                              <User className="w-3 h-3 text-[#94A3B8] shrink-0" />
                              <span className="truncate">{c.userEmail || c.userName || 'Anonymous'}</span>
                            </span>
                            <span className="inline-flex items-center gap-1 shrink-0 text-[#94A3B8]">
                              <Clock className="w-3 h-3 shrink-0" />
                              <span>{new Date(c.createdAt).toLocaleDateString()}</span>
                            </span>
                          </div>
                          <div className="grid grid-cols-1 xl:grid-cols-2 gap-2.5 pt-1">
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

                        {/* Right: Single View Button */}
                        <div className="shrink-0 flex justify-end">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/details/${complaintId}`);
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#F0F9FF] text-[#0284C7] border border-[#BAE6FD] hover:bg-[#0284C7] hover:text-white rounded-xl font-semibold text-xs transition-all cursor-pointer shadow-2xs"
                            title="View Complaint & All Actions"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Floating Bulk Actions Dock */}
              <AnimatePresence>
                {selectedIds.size > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 40 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 40 }}
                    className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#0F172A] text-white px-5 py-3 rounded-2xl shadow-2xl border border-white/10 flex items-center gap-4"
                  >
                    <div className="flex items-center gap-2 pr-3 border-r border-white/20">
                      <CheckCheck className="w-4 h-4 text-sky-400" />
                      <span className="text-xs font-bold whitespace-nowrap">
                        {tr(`${selectedIds.size} ${selectedIds.size === 1 ? 'ticket' : 'tickets'} selected`)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleBulkStatusChange('In Progress')}
                        disabled={bulkActionRunning}
                        className="px-3 py-1.5 bg-sky-600 hover:bg-sky-500 rounded-xl text-xs font-semibold transition cursor-pointer"
                      >
                        Set In Progress
                      </button>
                      <button
                        onClick={() => handleBulkStatusChange('Resolved')}
                        disabled={bulkActionRunning}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 rounded-xl text-xs font-semibold transition cursor-pointer"
                      >
                        Set Resolved
                      </button>
                      <button
                        onClick={() => exportToCSV(complaints.filter(c => selectedIds.has(c.id || c._id)))}
                        className="px-3 py-1.5 bg-white/10 hover:bg-white/20 rounded-xl text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        <span>Export Selected</span>
                      </button>
                      <button
                        onClick={() => setSelectedIds(new Set())}
                        className="p-1.5 text-gray-400 hover:text-white transition cursor-pointer ml-1"
                        title="Deselect All"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}

          {/* TAB 3: DEPARTMENTS BREAKDOWN & WORKLOAD */}
          {activeTab === 'departments' && (
            <motion.div 
              key="departments" 
              initial={{ opacity: 0, y: 10 }} 
              animate={{ opacity: 1, y: 0 }} 
              exit={{ opacity: 0, y: -10 }} 
              className="space-y-6"
            >
              {/* Header */}
              <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-xl bg-[#F0F9FF] border border-[#BAE6FD] flex items-center justify-center text-[#0284C7]">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-[#0F172A]">Department Workload & SLA Allocation</h2>
                    <p className="text-xs text-[#64748B]">Cross-department civic agency ticket distribution and resolution efficiency</p>
                  </div>
                </div>
                <button
                  onClick={() => exportToCSV(complaints)}
                  className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-[#F8FAFC] text-[#334155] border border-[#E2E8F0] hover:bg-[#F1F5F9] text-xs font-semibold transition cursor-pointer shadow-2xs"
                >
                  <Download className="w-3.5 h-3.5 text-[#0284C7]" />
                  <span>Export Department Report</span>
                </button>
              </div>

              {/* Department Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {departmentStats.map((d) => (
                  <div 
                    key={d.name}
                    className="bg-white p-5 rounded-2xl border border-[#E2E8F0] shadow-xs hover:shadow-md transition-all flex flex-col justify-between group"
                  >
                    <div>
                      {/* Department Title */}
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center space-x-2.5">
                          <span className="text-2xl">{d.meta.icon}</span>
                          <div>
                            <h3 className="font-bold text-sm text-[#0F172A] leading-tight">
                              {d.name.replace(' Department', '')}
                            </h3>
                            <p className="text-[11px] text-[#64748B]">Municipal Branch</p>
                          </div>
                        </div>
                        <span className="text-xs font-extrabold px-2.5 py-1 rounded-full bg-[#F0F9FF] text-[#0284C7] border border-[#BAE6FD]">
                          {tr(`${d.total} ${d.total === 1 ? 'ticket' : 'tickets'}`)}
                        </span>
                      </div>

                      {/* Progress Bar */}
                      <div className="my-3">
                        <div className="flex items-center justify-between text-xs mb-1 font-semibold">
                          <span className="text-[#64748B]">Resolution Efficiency</span>
                          <span className="text-emerald-600">{d.rate}%</span>
                        </div>
                        <div className="w-full bg-[#E2E8F0] h-2 rounded-full overflow-hidden flex">
                          <div 
                            className="bg-[#16A34A] h-full transition-all duration-500" 
                            style={{ width: `${d.rate}%` }} 
                            title={`Resolved: ${d.resolved}`}
                          />
                          <div 
                            className="bg-[#0284C7] h-full transition-all duration-500" 
                            style={{ width: `${d.total > 0 ? (d.inProgress / d.total) * 100 : 0}%` }} 
                            title={`In Progress: ${d.inProgress}`}
                          />
                        </div>
                      </div>

                      {/* Counts Deck */}
                      <div className="grid grid-cols-3 gap-2 mt-4 text-center">
                        <div className="p-2 rounded-xl bg-[#FFFBEB] border border-[#FDE68A]">
                          <p className="text-[10px] font-bold text-[#D97706] uppercase">Pending</p>
                          <p className="text-base font-extrabold text-[#92400E] mt-0.5">{d.pending}</p>
                        </div>
                        <div className="p-2 rounded-xl bg-[#F0F9FF] border border-[#BAE6FD]">
                          <p className="text-[10px] font-bold text-[#0284C7] uppercase">Active</p>
                          <p className="text-base font-extrabold text-[#0369A1] mt-0.5">{d.inProgress}</p>
                        </div>
                        <div className="p-2 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0]">
                          <p className="text-[10px] font-bold text-[#16A34A] uppercase">Resolved</p>
                          <p className="text-base font-extrabold text-[#166534] mt-0.5">{d.resolved}</p>
                        </div>
                      </div>
                    </div>

                    {/* Filter Shortcut */}
                    <button
                      onClick={() => {
                        setFilterDepartment(d.name);
                        setActiveTab('complaints');
                      }}
                      className="mt-5 w-full py-2.5 rounded-xl bg-[#F8FAFC] hover:bg-[#F0F9FF] text-[#0284C7] border border-[#E2E8F0] hover:border-[#BAE6FD] text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <span>{tr(`Filter Tickets (${d.total})`)}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {/* TAB: FIELD WORKERS & SMS DISPATCH */}
          {activeTab === 'workers' && (
            <motion.div 
              key="workers" 
              initial={{ opacity: 0, y: 10 }} 
              animate={{ opacity: 1, y: 0 }} 
              exit={{ opacity: 0, y: -10 }} 
              className="space-y-6"
            >
              {/* Header Banner */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-xs">
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="p-2 bg-[#EEF2FF] text-[#4F46E5] rounded-xl border border-[#C7D2FE]">
                      <HardHat className="w-5 h-5" />
                    </span>
                    <h2 className="text-xl font-extrabold text-[#0F172A] tracking-tight">Field Force & Email Dispatch</h2>
                  </div>
                  <p className="text-xs text-[#64748B] mt-1">Register municipal field staff and assign complaints with instant email notifications via Nodemailer.</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={openCreateWorkerModal}
                    className="px-4 py-2.5 rounded-xl bg-[#4F46E5] text-white hover:bg-[#4338CA] transition font-semibold text-xs flex items-center space-x-1.5 shadow-sm cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add New Worker</span>
                  </button>
                </div>
              </div>

              {/* Metric Highlights */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-2xl border border-[#E2E8F0] shadow-2xs">
                  <p className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">Total Staff</p>
                  <p className="text-2xl font-extrabold text-[#0F172A] mt-1">{workers.length}</p>
                </div>
                <div className="bg-white p-4 rounded-2xl border border-[#E2E8F0] shadow-2xs">
                  <p className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider">Active on Duty</p>
                  <p className="text-2xl font-extrabold text-emerald-700 mt-1">{workers.filter(w => w.status === 'Active').length}</p>
                </div>
                <div className="bg-white p-4 rounded-2xl border border-[#E2E8F0] shadow-2xs">
                  <p className="text-[11px] font-bold text-indigo-600 uppercase tracking-wider">Assigned Tasks</p>
                  <p className="text-2xl font-extrabold text-indigo-700 mt-1">{complaints.filter(c => normalizeComplaintStatus(c.status) === 'Assigned').length}</p>
                </div>
                <div className="bg-white p-4 rounded-2xl border border-[#E2E8F0] shadow-2xs">
                  <p className="text-[11px] font-bold text-amber-600 uppercase tracking-wider">Busy / On Task</p>
                  <p className="text-2xl font-extrabold text-amber-700 mt-1">{workers.filter(w => w.status === 'Busy').length}</p>
                </div>
              </div>

              {/* Search & Filter Toolbar */}
              <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-white p-4 rounded-2xl border border-[#E2E8F0] shadow-xs">
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Search by worker name, email, phone, city..."
                    value={workerSearchQuery}
                    onChange={(e) => setWorkerSearchQuery(e.target.value)}
                    className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl pl-9 pr-3 py-2 text-xs text-[#0F172A] focus:outline-none focus:bg-white focus:border-[#4F46E5]"
                  />
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <select
                    value={workerFilterDept}
                    onChange={(e) => setWorkerFilterDept(e.target.value)}
                    className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-xs text-[#0F172A] outline-none cursor-pointer"
                  >
                    <option value="All">All Departments</option>
                    {WORKER_DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>{dept}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Workers Directory Table */}
              <div className="bg-white rounded-2xl overflow-hidden border border-[#E2E8F0] shadow-xs">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B] text-[11px] font-bold uppercase tracking-wider">
                      <th className="py-3.5 px-6 font-semibold">Worker Name</th>
                      <th className="py-3.5 px-4 font-semibold">Department</th>
                      <th className="py-3.5 px-4 font-semibold">Contact & Email Dispatch</th>
                      <th className="py-3.5 px-4 font-semibold">Age & City</th>
                      <th className="py-3.5 px-4 font-semibold text-center">Status</th>
                      <th className="py-3.5 px-4 font-semibold text-center">Active Tasks</th>
                      <th className="py-3.5 px-6 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9] text-xs">
                    {loadingWorkers ? (
                      <tr>
                        <td colSpan="7" className="p-8 text-center text-[#94A3B8]">Loading field workers...</td>
                      </tr>
                    ) : filteredWorkers.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="p-10 text-center">
                          <HardHat className="w-10 h-10 text-[#CBD5E1] mx-auto mb-2" />
                          <p className="text-sm font-bold text-[#0F172A]">No field workers found</p>
                          <p className="text-xs text-[#94A3B8] mt-1">Register municipal field staff to enable email-based task dispatch.</p>
                          <button
                            onClick={openCreateWorkerModal}
                            className="mt-4 px-4 py-2 bg-[#EEF2FF] text-[#4F46E5] hover:bg-[#4F46E5] hover:text-white rounded-xl text-xs font-bold transition cursor-pointer"
                          >
                            + Register Field Worker
                          </button>
                        </td>
                      </tr>
                    ) : filteredWorkers.map((w) => (
                      <tr key={w._id || w.id} className="hover:bg-[#F8FAFC] transition-colors">
                        <td className="py-3.5 px-6">
                          <div className="flex items-center space-x-3">
                            <div className="w-8 h-8 rounded-xl bg-[#EEF2FF] border border-[#C7D2FE] flex items-center justify-center text-[#4F46E5] shrink-0 font-bold text-xs">
                              {w.name?.charAt(0)?.toUpperCase() || 'W'}
                            </div>
                            <div>
                              <p className="font-bold text-[#0F172A]">{w.name}</p>
                              <p className="text-[10px] text-[#94A3B8]">ID: #{String(w._id || w.id).slice(-5)}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-[#F0F9FF] text-[#0369A1] border border-[#BAE6FD]">
                            {w.department}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex flex-col gap-1">
                            {w.phone ? (
                              <span className="inline-flex items-center gap-1 font-mono text-xs text-[#0F172A] bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-0.5 rounded-lg font-bold w-fit">
                                <Phone className="w-3 h-3 text-[#16A34A]" />
                                +91 {w.phone}
                              </span>
                            ) : (
                              <span className="text-[10px] text-[#94A3B8]">No phone provided</span>
                            )}
                            {w.email ? (
                              <span className="inline-flex items-center gap-1 text-[11px] text-[#0284C7] font-medium">
                                <Mail className="w-3 h-3 shrink-0" />
                                <span className="truncate max-w-[180px]">{w.email}</span>
                              </span>
                            ) : (
                              <span className="text-[10px] text-amber-600 font-medium">No email added</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="text-[#475569] font-medium">{tr(`${w.age} yrs`)} • <span className="font-bold text-[#0F172A]">{w.city}</span></span>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <select
                            value={w.status || 'Active'}
                            onChange={(e) => handleStatusChangeWorker(w._id || w.id, e.target.value)}
                            className={`text-[10px] font-bold px-2 py-1 rounded-full outline-none border cursor-pointer ${
                              w.status === 'Active'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : w.status === 'Busy'
                                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                                  : 'bg-slate-50 text-slate-600 border-slate-200'
                            }`}
                          >
                            <option value="Active">Active</option>
                            <option value="Busy">Busy</option>
                            <option value="On-Leave">On-Leave</option>
                          </select>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#EEF2FF] text-[#4F46E5] font-extrabold text-xs">
                            {w.activeTasksCount || 0}
                          </span>
                        </td>
                        <td className="py-3.5 px-6 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditWorkerModal(w)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#F0F9FF] text-[#0284C7] hover:bg-[#0284C7] hover:text-white border border-[#BAE6FD] rounded-lg text-[11px] font-semibold transition cursor-pointer"
                              title="Edit Worker Details"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteWorker(w._id || w.id, w.name)}
                              className="p-1.5 bg-[#FFF1F2] text-[#E11D48] hover:bg-[#E11D48] hover:text-white rounded-lg transition cursor-pointer"
                              title="Remove Worker"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </motion.div>
          )}

          {/* TAB 4: FLAGGED & ANOMALY QUEUE */}
          {activeTab === 'flagged' && (
            <motion.div 
              key="flagged" 
              initial={{ opacity: 0, y: 10 }} 
              animate={{ opacity: 1, y: 0 }} 
              exit={{ opacity: 0, y: -10 }} 
              className="space-y-6"
            >
              {/* Header Banner */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-xs">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-xl bg-[#FFF1F2] border border-[#FECDD3] flex items-center justify-center text-[#E11D48]">
                    <Shield className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-[#0F172A]">AI Flagged & Anomaly Moderation</h2>
                    <p className="text-xs text-[#64748B]">Reports with detected duplicates, distance anomalies, or low confidence scores</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs px-3 py-1 rounded-full bg-[#FFF7ED] text-[#EA580C] font-bold border border-[#FFEDD5]">
                    {tr(`${flaggedComplaints.length} Suspicious`)}
                  </span>
                  <span className="text-xs px-3 py-1 rounded-full bg-[#FFF1F2] text-[#E11D48] font-bold border border-[#FECDD3]">
                    {tr(`${spamComplaints.length} Spam`)}
                  </span>
                </div>
              </div>

              {/* Moderation Cards */}
              {flaggedComplaints.length === 0 ? (
                <div className="bg-white rounded-2xl p-12 text-center border border-[#E2E8F0] shadow-xs">
                  <CheckCircle2 className="w-12 h-12 text-[#16A34A] mx-auto mb-3 opacity-70" />
                  <h3 className="text-lg font-bold text-[#0F172A] mb-1">Queue Clear</h3>
                  <p className="text-xs text-[#64748B]">No flagged complaints currently pending administrative review.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {flaggedComplaints.map((c) => (
                    <div
                      key={c.id || c._id}
                      className="bg-white rounded-2xl border border-[#E2E8F0] hover:border-[#BAE6FD] shadow-xs hover:shadow-md transition-all overflow-hidden p-6 cursor-pointer"
                      onClick={() => navigate(`/details/${c.id || c._id}`)}
                    >
                      <div className="flex flex-col md:flex-row items-start gap-5">
                        {/* Image Preview */}
                        <div className="relative w-32 h-32 rounded-xl overflow-hidden shrink-0 border border-[#E2E8F0]">
                          <img src={c.imageUrl} alt="Issue" className="w-full h-full object-cover" crossOrigin="anonymous" />
                          <div className="absolute top-1.5 left-1.5 px-2 py-0.5 bg-rose-600/90 backdrop-blur text-[9px] font-bold rounded text-white shadow-xs">
                            FLAGGED
                          </div>
                        </div>

                        {/* Details */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <h4 className="font-bold text-[#0F172A] text-base">{c.problemType}</h4>
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] px-2.5 py-0.5 rounded-full font-bold bg-[#F1F5F9] text-[#334155]">
                                {normalizeComplaintStatus(c.status)}
                              </span>
                              <span className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold ${
                                normalizeComplaintSeverity(c.severity) === 'High' ? 'bg-[#FFF1F2] text-[#E11D48]' : normalizeComplaintSeverity(c.severity) === 'Medium' ? 'bg-[#FFF7ED] text-[#EA580C]' : 'bg-[#ECFDF5] text-[#059669]'
                              }`}>
                                {tr(`${normalizeComplaintSeverity(c.severity)} Priority`)}
                              </span>
                            </div>
                          </div>

                          <p className="text-xs text-[#64748B] mb-3 line-clamp-2">{c.description}</p>

                          {/* Flag Reason Callout */}
                          <div className="bg-[#FFF1F2] border border-[#FECDD3] rounded-xl px-3.5 py-2.5 mb-3">
                            <p className="text-[10px] font-bold text-[#9F1239] uppercase tracking-wider mb-0.5">⚠️ Anomaly Reason</p>
                            <p className="text-xs font-semibold text-[#E11D48]">{c.flagReason || 'Flagged by automated heuristic detection'}</p>
                          </div>

                          {/* Validation Checks */}
                          <div className="grid grid-cols-3 gap-3 text-xs mb-3">
                            <div className="p-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
                              <p className="text-[10px] font-semibold text-[#64748B] mb-0.5">Image Authenticity</p>
                              <p className={`font-bold ${c.imageValidation?.isValid === false ? 'text-[#E11D48]' : 'text-[#16A34A]'}`}>
                                {c.imageValidation?.isValid === false ? '❌ Flagged' : '✅ Verified'}
                              </p>
                            </div>
                            <div className="p-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
                              <p className="text-[10px] font-semibold text-[#64748B] mb-0.5">Location Radius</p>
                              <p className={`font-bold ${c.locationVerified ? 'text-[#16A34A]' : 'text-[#EA580C]'}`}>
                                {c.locationVerified ? '✅ In Bounds' : `⚠️ ${c.locationDistance || 0}km away`}
                              </p>
                            </div>
                            <div className="p-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
                              <p className="text-[10px] font-semibold text-[#64748B] mb-0.5">Category Match</p>
                              <p className={`font-bold ${c.categoryMatch?.matches === false ? 'text-[#E11D48]' : 'text-[#16A34A]'}`}>
                                {c.categoryMatch?.matches === false ? '❌ Mismatch' : '✅ Consistent'}
                              </p>
                            </div>
                          </div>

                          {/* Dual Timelines */}
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 mb-3">
                            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2">
                              <p className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider mb-1">
                                Resolution Lifecycle
                              </p>
                              <StatusTracker status={c.status} size="sm" />
                            </div>
                            <TimeboundTimeline complaint={c} compact />
                          </div>

                          {/* Metadata */}
                          <div className="flex items-center gap-2 text-[11px] text-[#94A3B8]">
                            <User className="w-3 h-3" />
                            <span>{c.userName || 'Anonymous'}</span>
                            <span>•</span>
                            <span>{c.userEmail || 'No email provided'}</span>
                            <span>•</span>
                            <span>{new Date(c.createdAt).toLocaleDateString()}</span>
                          </div>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex items-center gap-3 mt-5 pt-4 border-t border-[#F1F5F9]">
                        <button
                          onClick={(e) => { e.stopPropagation(); handleApproveComplaint(c); }}
                          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#F0FDF4] text-[#16A34A] hover:bg-[#16A34A] hover:text-white border border-[#BBF7D0] transition-all font-semibold text-xs cursor-pointer shadow-2xs"
                        >
                          <Check className="w-3.5 h-3.5" /> Accept Issue
                        </button>
                        
                        <button
                          onClick={(e) => { e.stopPropagation(); handleRejectComplaint(c); }}
                          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#FFFBEB] text-[#D97706] hover:bg-[#D97706] hover:text-white border border-[#FDE68A] transition-all font-semibold text-xs cursor-pointer shadow-2xs"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Reject
                        </button>
                        
                        <button
                          onClick={(e) => { e.stopPropagation(); handleMarkSpam(c); }}
                          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#FFF1F2] text-[#E11D48] hover:bg-[#E11D48] hover:text-white border border-[#FECDD3] transition-all font-semibold text-xs cursor-pointer shadow-2xs"
                        >
                          <AlertTriangle className="w-3.5 h-3.5" /> Mark Spam
                        </button>

                        <button
                          onClick={(e) => { e.stopPropagation(); handleDeleteComplaint(c.id || c._id); }}
                          className="py-2.5 px-3.5 rounded-xl bg-[#F8FAFC] text-[#64748B] hover:bg-[#FFF1F2] hover:text-[#E11D48] border border-[#E2E8F0] transition-all cursor-pointer shadow-2xs"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {/* TAB 5: MAP CLUSTERING & GEOGRAPHIC VIEW */}
          {activeTab === 'map' && (
            <motion.div 
              key="map" 
              initial={{ opacity: 0, y: 10 }} 
              animate={{ opacity: 1, y: 0 }} 
              exit={{ opacity: 0, y: -10 }} 
              className="space-y-4 h-[calc(100vh-130px)] flex flex-col"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-[#E2E8F0] shadow-xs shrink-0">
                <div className="flex items-center space-x-3">
                  <div className="w-9 h-9 rounded-xl bg-[#F0F9FF] border border-[#BAE6FD] flex items-center justify-center text-[#0284C7]">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-[#0F172A]">Geographic Map Validation</h2>
                    <p className="text-xs text-[#64748B]">Interactive geospatial pin cluster for localized incident resolution</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setMapHighPriorityOnly(!mapHighPriorityOnly)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                      mapHighPriorityOnly 
                        ? 'bg-[#FFF1F2] text-[#E11D48] border-[#FECDD3]' 
                        : 'bg-[#F8FAFC] text-[#64748B] border-[#E2E8F0]'
                    }`}
                  >
                    {mapHighPriorityOnly ? '⚠️ High Priority Only' : 'Show All Priorities'}
                  </button>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#FFFBEB] text-[#D97706] border border-[#FDE68A]">
                    {tr(`${statusCounts[0].value} Pending`)}
                  </span>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#F0FDF4] text-[#16A34A] border border-[#BBF7D0]">
                    {tr(`${statusCounts[2].value} Resolved`)}
                  </span>
                </div>
              </div>

              <div className="flex-1 bg-white rounded-2xl overflow-hidden border border-[#E2E8F0] shadow-xs relative">
                {loadError ? (
                  <div className="w-full h-full flex items-center justify-center bg-[#F8FAFC] text-xs text-[#64748B]">
                    Map preview unavailable.
                  </div>
                ) : !isLoaded ? (
                  <div className="w-full h-full flex items-center justify-center bg-[#F8FAFC]">
                    <div className="w-8 h-8 border-3 border-[#0284C7] border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : (
                  <GoogleMap
                    mapContainerStyle={mapContainerStyle}
                    center={adminHotspot.center}
                    zoom={12}
                    options={{ disableDefaultUI: false, mapId: 'civic_map' }}
                    onLoad={(map) => {
                      setAdminMapInstance(map);
                      if (mapComplaints.length > 0) {
                        focusMapOnHotspot(map, mapComplaints);
                      }
                    }}
                    onUnmount={() => setAdminMapInstance(null)}
                  >
                    {adminMapInstance && mapComplaints.map(c => {
                      const coords = getComplaintCoords(c);
                      if (!coords) return null;
                      return (
                        <AdvancedMarker
                          key={c.id || c._id}
                          map={adminMapInstance}
                          position={coords}
                          onClick={() => setSelectedMapMarker(c)}
                        />
                      );
                    })}

                    {selectedMapMarker && getComplaintCoords(selectedMapMarker) && (
                      <InfoWindowF
                        position={getComplaintCoords(selectedMapMarker)}
                        onCloseClick={() => setSelectedMapMarker(null)}
                      >
                        <div className="p-2 max-w-[220px] text-[#0F172A]">
                          <p className="font-bold text-sm mb-1">{selectedMapMarker.problemType}</p>
                          <p className="text-xs text-[#64748B] line-clamp-2">{selectedMapMarker.locationAddress || 'No street details'}</p>
                          <div className="mt-2.5 flex items-center justify-between">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              normalizeComplaintStatus(selectedMapMarker.status) === 'Resolved' ? 'bg-emerald-100 text-emerald-800' :
                              ['In Progress', 'Assigned'].includes(normalizeComplaintStatus(selectedMapMarker.status)) ? 'bg-blue-100 text-blue-800' :
                              'bg-amber-100 text-amber-800'
                            }`}>
                              {normalizeComplaintStatus(selectedMapMarker.status)}
                            </span>
                            <button
                              onClick={() => navigate(`/details/${selectedMapMarker.id || selectedMapMarker._id}`)}
                              className="text-[10px] font-semibold text-[#0284C7] hover:underline cursor-pointer"
                            >
                              Inspect Details →
                            </button>
                          </div>
                        </div>
                      </InfoWindowF>
                    )}
                  </GoogleMap>
                )}
              </div>
            </motion.div>
          )}

          {/* TAB 6: ACCESS CONTROL, REPUTATION & USERS */}
          {activeTab === 'users' && (
            <motion.div 
              key="users" 
              initial={{ opacity: 0, y: 10 }} 
              animate={{ opacity: 1, y: 0 }} 
              exit={{ opacity: 0, y: -10 }} 
              className="space-y-6"
            >
              {/* Header */}
              <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-[#0F172A]">User Access & Citizen Credibility</h2>
                  <p className="text-xs text-[#64748B]">Manage administrative privileges, review elevation requests, and manage citizen reliability ratings</p>
                </div>
                <div className="relative w-full md:w-64">
                  <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Search citizens & admins..."
                    value={userSearchQuery}
                    onChange={(e) => setUserSearchQuery(e.target.value)}
                    className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl pl-9 pr-3 py-1.5 text-xs text-[#0F172A] focus:outline-none focus:bg-white focus:border-[#0284C7]"
                  />
                </div>
              </div>

              {/* Pending Admin Requests Section */}
              {adminRequests.length > 0 && (
                <div className="bg-[#FFF1F2] border border-[#FECDD3] rounded-2xl p-6">
                  <h3 className="text-sm font-bold text-[#9F1239] mb-3 flex items-center">
                    <Shield className="w-4 h-4 text-[#E11D48] mr-2" /> 
                    {tr(`Pending Admin Elevation Requests (${adminRequests.length})`)}
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {adminRequests.map((req) => (
                      <div key={req.id} className="bg-white p-4 rounded-xl flex items-center justify-between border border-[#FECDD3] shadow-2xs">
                        <div className="min-w-0 pr-2">
                          <p className="font-bold text-[#0F172A] text-xs truncate">{req.name}</p>
                          <p className="text-[11px] text-[#64748B] truncate">{req.email}</p>
                        </div>
                        <div className="flex space-x-1.5 shrink-0">
                          <button 
                            onClick={() => handleApproveRequest(req.uid, req.name)} 
                            className="p-1.5 bg-[#F0FDF4] text-[#16A34A] hover:bg-[#16A34A] hover:text-white rounded-lg transition cursor-pointer"
                            title="Approve Admin Access"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button 
                            onClick={() => handleRejectRequest(req.uid, req.name)} 
                            className="p-1.5 bg-[#FFF1F2] text-[#E11D48] hover:bg-[#E11D48] hover:text-white rounded-lg transition cursor-pointer"
                            title="Reject Request"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Users Directory Table */}
              <div className="bg-white rounded-2xl overflow-hidden border border-[#E2E8F0] shadow-xs">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B] text-[11px] font-bold uppercase tracking-wider">
                      <th className="py-3.5 px-6 font-semibold">User Details</th>
                      <th className="py-3.5 px-4 font-semibold">Role</th>
                      <th className="py-3.5 px-4 font-semibold text-center">Citizen Credibility</th>
                      <th className="py-3.5 px-6 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9] text-xs">
                    {loadingUsers ? (
                      <tr>
                        <td colSpan="4" className="p-8 text-center text-[#94A3B8]">Loading user registry...</td>
                      </tr>
                    ) : filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan="4" className="p-8 text-center text-[#94A3B8]">No users found matching query.</td>
                      </tr>
                    ) : filteredUsers.map((u) => {
                      const rep = u.reputation ?? 100;
                      const repTier = rep >= 90 ? 'Trusted Citizen ⭐' : rep >= 60 ? 'Verified' : 'Under Review ⚠️';
                      const repColor = rep >= 90 ? 'text-emerald-700 bg-emerald-50 border-emerald-200' : rep >= 60 ? 'text-sky-700 bg-sky-50 border-sky-200' : 'text-rose-700 bg-rose-50 border-rose-200';

                      return (
                        <tr key={u.id} className="hover:bg-[#F8FAFC] transition-colors">
                          <td className="py-3.5 px-6">
                            <p className="font-bold text-[#0F172A]">{u.name || 'Anonymous User'}</p>
                            <p className="text-[11px] text-[#64748B]">{u.email}</p>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className={`inline-flex items-center space-x-1 px-2.5 py-0.5 text-[10px] font-bold rounded-full ${
                              u.role === 'admin' 
                                ? 'bg-[#FFF1F2] text-[#E11D48] border border-[#FECDD3]' 
                                : 'bg-[#F0FDF4] text-[#16A34A] border border-[#BBF7D0]'
                            }`}>
                              {u.role === 'admin' ? 'Administrator' : 'Citizen'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <span className={`inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full border ${repColor}`}>
                              {tr(repTier)} ({tr(`${rep}pts`)})
                            </span>
                          </td>
                          <td className="py-3.5 px-6 text-right">
                            <div className="flex items-center justify-end space-x-2">
                              {u.role === 'admin' ? (
                                <button 
                                  onClick={() => handleDemote(u.uid, u.name)} 
                                  disabled={u.uid === userData?.uid} 
                                  className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-[#F8FAFC] text-[#64748B] hover:bg-[#FFF1F2] hover:text-[#E11D48] border border-[#E2E8F0] disabled:opacity-40 transition-colors cursor-pointer"
                                >
                                  Demote
                                </button>
                              ) : (
                                <button 
                                  onClick={() => handlePromote(u.uid, u.name)} 
                                  className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-[#F0F9FF] text-[#0284C7] hover:bg-[#0284C7] hover:text-white border border-[#BAE6FD] transition-colors cursor-pointer"
                                >
                                  Make Admin
                                </button>
                              )}
                              <button
                                onClick={() => handleAdjustReputation(u.uid, 'valid')}
                                className="px-2 py-1 text-[10px] font-bold rounded-lg bg-[#F0FDF4] text-[#16A34A] border border-[#BBF7D0] hover:bg-[#16A34A] hover:text-white transition cursor-pointer"
                                title="Boost reputation score"
                              >
                                +10 Rep
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </motion.div>
          )}

          {/* TAB 7: AUDIT LOG & RECENT SYSTEM ACTIVITY */}
          {activeTab === 'audit' && (
            <motion.div 
              key="audit" 
              initial={{ opacity: 0, y: 10 }} 
              animate={{ opacity: 1, y: 0 }} 
              exit={{ opacity: 0, y: -10 }} 
              className="space-y-6"
            >
              {/* Header */}
              <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-xl bg-[#F0F9FF] border border-[#BAE6FD] flex items-center justify-center text-[#0284C7]">
                    <History className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-[#0F172A]">Incident Audit Log & System Activity</h2>
                    <p className="text-xs text-[#64748B]">Real-time chronological audit trail of complaint lifecycle transitions and administrative actions</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="relative w-full md:w-56">
                    <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input 
                      type="text"
                      placeholder="Search activity..."
                      value={auditSearchQuery}
                      onChange={(e) => setAuditSearchQuery(e.target.value)}
                      className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl pl-9 pr-3 py-1.5 text-xs text-[#0F172A] focus:outline-none focus:bg-white focus:border-[#0284C7]"
                    />
                  </div>
                </div>
              </div>

              {/* Filter Pills */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {['All', 'resolve', 'progress', 'flag', 'proof'].map(filter => (
                  <button
                    key={filter}
                    onClick={() => setAuditFilter(filter)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer capitalize ${
                      auditFilter === filter 
                        ? 'bg-[#0284C7] text-white' 
                        : 'bg-white text-[#64748B] hover:text-[#0F172A] border border-[#E2E8F0]'
                    }`}
                  >
                    {filter === 'All' ? 'All Activity' : filter === 'resolve' ? 'Resolutions' : filter === 'progress' ? 'Status Updates' : filter === 'flag' ? 'AI Flags' : 'Evidence Uploads'}
                  </button>
                ))}
              </div>

              {/* Activity Timeline List */}
              <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs p-6">
                {filteredAuditLogs.length === 0 ? (
                  <div className="py-12 text-center text-[#94A3B8]">
                    <History className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <p className="font-semibold text-sm text-[#0F172A]">No activity entries match your filter</p>
                  </div>
                ) : (
                  <div className="relative border-l-2 border-[#E2E8F0] ml-4 pl-6 space-y-6">
                    {filteredAuditLogs.map((item) => (
                      <div key={item.id} className="relative group">
                        {/* Dot indicator */}
                        <div className={`absolute -left-[31px] top-1 w-3.5 h-3.5 rounded-full border-2 border-white shadow-xs ${
                          item.type === 'resolve' ? 'bg-[#16A34A]' :
                          item.type === 'flag' ? 'bg-[#E11D48]' :
                          item.type === 'proof' ? 'bg-[#9333EA]' :
                          'bg-[#0284C7]'
                        }`} />

                        <div className="bg-[#F8FAFC] hover:bg-[#F1F5F9] p-4 rounded-xl border border-[#E2E8F0] transition flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-bold text-[#0284C7] bg-[#F0F9FF] px-2 py-0.5 rounded border border-[#BAE6FD]">
                                {item.ticketCode}
                              </span>
                              <h4 className="font-bold text-sm text-[#0F172A]">{item.title}</h4>
                            </div>
                            <p className="text-xs text-[#64748B] mt-1">{item.details}</p>
                            <p className="text-[10px] text-[#94A3B8] mt-1.5 flex items-center gap-1.5">
                              <span>Actor: <b className="text-[#475569]">{item.user}</b></span>
                              <span>•</span>
                              <span>{item.timestamp ? item.timestamp.toLocaleString() : 'Recent'}</span>
                            </p>
                          </div>

                          <button
                            onClick={() => navigate(`/details/${item.complaintId}`)}
                            className="self-start sm:self-center px-3 py-1.5 rounded-lg bg-white hover:bg-[#0284C7] hover:text-white text-[#0284C7] border border-[#BAE6FD] text-xs font-semibold transition cursor-pointer flex items-center gap-1 shrink-0"
                          >
                            <span>Inspect</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}
      </main>

      {/* Multipurpose Action Modal */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }} 
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 sm:p-6"
            onClick={() => setModalOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 10 }} 
              animate={{ scale: 1, opacity: 1, y: 0 }} 
              exit={{ scale: 0.95, opacity: 0, y: 10 }}
              onClick={(e) => e.stopPropagation()}
              className={`bg-white p-6 sm:p-7 rounded-2xl w-full ${modalType === 'letter' ? 'max-w-2xl' : 'max-w-md'} space-y-5 border border-[#E2E8F0] shadow-xl`}
            >
              <div className="flex items-center justify-between pb-3 border-b border-[#F1F5F9]">
                <h3 className="text-lg font-bold text-[#0F172A] tracking-tight">
                  {modalType === 'resolve' && 'Mark Issue as Resolved'}
                  {modalType === 'verification' && 'Override Verification Status'}
                  {modalType === 'remark' && 'Add Timeline Remark'}
                  {modalType === 'letter' && 'Official Complaint Letter'}
                  {modalType === 'flag' && (modalTarget?.alreadyFlagged ? 'Manage Flagged Complaint' : 'Flag Complaint to Queue')}
                </h3>
                <button 
                  onClick={() => setModalOpen(false)} 
                  className="p-1 rounded-lg text-[#94A3B8] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5"/>
                </button>
              </div>

              {/* RESOLVE ISSUE CONTENT */}
              {modalType === 'resolve' && (
                <>
                  <p className="text-xs text-[#64748B]">Attach an optional photo showing the completed civic repair or resolution as proof.</p>
                  
                  {/* Hidden file inputs */}
                  <input
                    ref={resolveInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleResolveFileChange}
                    className="hidden"
                  />
                  <input
                    ref={resolveCameraRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleResolveFileChange}
                    className="hidden"
                  />

                  {resolvePreview ? (
                    <div className="space-y-3">
                      <div className="relative w-full rounded-xl overflow-hidden border border-[#E2E8F0] group shadow-xs">
                        <img src={resolvePreview} alt="Evidence" className="w-full h-48 object-cover" />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <button
                            type="button"
                            onClick={() => { setResolveFile(null); setResolvePreview(null); setResolveVerifyResult(null); }}
                            className="bg-red-600 text-white p-2.5 rounded-full hover:bg-red-700 transition shadow cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                        {resolveVerifyResult?.verified && (
                          <div className="absolute bottom-2 left-2 px-2.5 py-1 bg-emerald-600/90 backdrop-blur text-[10px] font-bold rounded-full text-white flex items-center gap-1 shadow-xs">
                            <CheckCircle2 className="w-3 h-3" />
                            Verified Evidence
                          </div>
                        )}
                      </div>
                      <ResolutionVerificationBanner verifying={resolveUploading} result={resolveVerifyResult} />
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-3">
                      <div
                        onClick={() => resolveInputRef.current?.click()}
                        className="w-full border-2 border-dashed border-[#CBD5E1] hover:border-[#0284C7] rounded-xl p-6 flex flex-col items-center justify-center cursor-pointer transition-all hover:bg-[#F0F9FF]/30 group"
                      >
                        <div className="p-3 bg-[#F0F9FF] rounded-xl mb-2 group-hover:scale-105 transition-transform">
                          <UploadCloud className="w-6 h-6 text-[#0284C7]" />
                        </div>
                        <p className="text-xs text-[#0F172A] font-semibold">Click to upload resolved image</p>
                        <p className="text-[11px] text-[#94A3B8] mt-0.5">JPG, PNG up to 10MB</p>
                      </div>
                      
                      <button
                        type="button"
                        onClick={() => resolveCameraRef.current?.click()}
                        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[#F0F9FF] text-[#0284C7] rounded-xl border border-[#BAE6FD] hover:bg-[#E0F2FE] transition-all font-semibold text-xs cursor-pointer shadow-2xs"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>Snap Photo with Camera</span>
                      </button>
                    </div>
                  )}
                </>
              )}
              
              {/* VERIFICATION OVERRIDE CONTENT */}
              {modalType === 'verification' && (
                <>
                  <p className="text-xs text-[#64748B]">Provide an optional administrative reason for setting verification status to <b>{modalTarget?.newVerification}</b>.</p>
                  <textarea 
                    value={modalInput} 
                    onChange={(e) => setModalInput(e.target.value)} 
                    placeholder="Enter reason for verification override..." 
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl px-3.5 py-2.5 text-xs text-[#0F172A] focus:outline-none focus:bg-white focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20 resize-none h-24" 
                  />
                </>
              )}

              {/* REMARK CONTENT */}
              {modalType === 'remark' && (
                <>
                  <p className="text-xs text-[#64748B]">This remark will appear in the complaint tracking timeline for citizens and officials.</p>
                  <textarea 
                    value={modalInput} 
                    onChange={(e) => setModalInput(e.target.value)} 
                    placeholder="Enter timeline update or remark..." 
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl px-3.5 py-2.5 text-xs text-[#0F172A] focus:outline-none focus:bg-white focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20 resize-none h-24" 
                  />
                </>
              )}

              {/* FLAG COMPLAINT CONTENT */}
              {modalType === 'flag' && (
                <>
                  <p className="text-xs text-[#64748B]">
                    Flagging <b>{modalTarget?.problemType || 'this complaint'}</b> moves it to the <b>Flagged Queue</b> for moderation and anomaly review.
                  </p>
                  <textarea 
                    value={modalInput} 
                    onChange={(e) => setModalInput(e.target.value)} 
                    placeholder="Enter flag reason (optional, e.g., Suspected duplicate, unclear photo, wrong location)..." 
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl px-3.5 py-2.5 text-xs text-[#0F172A] focus:outline-none focus:bg-white focus:border-[#D97706] focus:ring-2 focus:ring-[#D97706]/20 resize-none h-24" 
                  />
                </>
              )}

              {/* LETTER CONTENT */}
              {modalType === 'letter' && (
                <div className="bg-[#F8FAFC] p-5 rounded-xl border border-[#E2E8F0] max-h-[55vh] overflow-y-auto">
                  <div className="text-[#334155] whitespace-pre-wrap text-xs leading-relaxed font-serif">
                    {modalTarget?.formalLetter || 'No official letter was generated for this issue.'}
                  </div>
                  {modalTarget?.translatedLetter && (
                    <div className="mt-5 pt-5 border-t border-[#E2E8F0]">
                      <p className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider mb-2">
                        {tr(`Translated Letter (${modalTarget?.language})`)}
                      </p>
                      <div className="text-[#334155] whitespace-pre-wrap text-xs leading-relaxed font-serif">
                        {modalTarget?.translatedLetter}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Modal Footer Controls */}
              <div className="flex space-x-3 pt-2">
                {modalType !== 'letter' && (
                  <button 
                    onClick={() => setModalOpen(false)} 
                    className="flex-1 py-2.5 rounded-xl border border-[#CBD5E1] text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
                {modalType === 'flag' && modalTarget?.alreadyFlagged && (
                  <button 
                    onClick={handleUnflagComplaint} 
                    className="flex-1 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Unflag
                  </button>
                )}
                {modalType !== 'letter' ? (
                  <button 
                    onClick={submitModal} 
                    disabled={resolveUploading || (modalType === 'resolve' && Boolean(resolveFile) && !resolveVerifyResult?.verified)}
                    className={`flex-1 py-2.5 rounded-xl text-white font-semibold text-xs shadow-xs transition-colors cursor-pointer disabled:opacity-50 ${
                      modalType === 'flag'
                        ? 'bg-[#D97706] hover:bg-[#B45309]'
                        : 'bg-[#0284C7] hover:bg-[#0369A1]'
                    }`}
                  >
                    {resolveUploading
                      ? 'Verifying...'
                      : modalType === 'flag'
                        ? (modalTarget?.alreadyFlagged ? 'Update Flag' : 'Flag Complaint')
                        : 'Confirm'}
                  </button>
                ) : (
                  <button 
                    onClick={() => setModalOpen(false)} 
                    className="w-full py-2.5 rounded-xl bg-[#0F172A] text-white font-semibold text-xs hover:bg-[#1E293B] transition-colors cursor-pointer"
                  >
                    Close
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal: Add / Edit Field Worker */}
      <AnimatePresence>
        {workerModalOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => { setWorkerModalOpen(false); resetWorkerForm(); }}
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 overflow-hidden"
            >
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center space-x-3">
                  <div className={`p-2.5 rounded-xl border ${editingWorkerId ? 'bg-sky-50 text-sky-600 border-sky-100' : 'bg-amber-50 text-amber-600 border-amber-100'}`}>
                    {editingWorkerId ? <Pencil className="w-5 h-5" /> : <HardHat className="w-5 h-5" />}
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-800">
                      {editingWorkerId ? 'Edit Field Worker' : 'Register Field Worker'}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {editingWorkerId
                        ? 'Update worker profile, department, contact details, or availability.'
                        : 'Add an on-ground technician to receive task assignments via Email.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => { setWorkerModalOpen(false); resetWorkerForm(); }}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSubmitWorker} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ramesh Patil"
                    value={newWorkerData.name}
                    onChange={(e) => setNewWorkerData({ ...newWorkerData, name: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Phone Number <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <div className="flex items-center">
                    <span className="px-3 py-2 bg-slate-100 text-slate-600 text-xs font-medium border border-r-0 border-slate-200 rounded-l-xl">
                      +91
                    </span>
                    <input
                      type="tel"
                      placeholder="9876543210 (optional)"
                      value={newWorkerData.phone}
                      onChange={(e) => setNewWorkerData({ ...newWorkerData, phone: e.target.value })}
                      className="w-full px-3.5 py-2 text-xs rounded-r-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address (For Assignment Alerts)</label>
                  <input
                    type="email"
                    required
                    placeholder="worker@example.com"
                    value={newWorkerData.email}
                    onChange={(e) => setNewWorkerData({ ...newWorkerData, email: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                  />
                  <span className="text-[10px] text-slate-400 mt-1 block">Task assignment notifications will be emailed automatically via Nodemailer.</span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
                    <select
                      value={newWorkerData.department}
                      onChange={(e) => setNewWorkerData({ ...newWorkerData, department: e.target.value })}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 bg-white"
                    >
                      {WORKER_DEPARTMENTS.map((dept) => (
                        <option key={dept} value={dept}>{dept}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Age</label>
                    <input
                      type="number"
                      min="18"
                      max="75"
                      required
                      value={newWorkerData.age}
                      onChange={(e) => setNewWorkerData({ ...newWorkerData, age: e.target.value })}
                      className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">City / Jurisdiction</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Pune, Mumbai, Delhi"
                    value={newWorkerData.city}
                    onChange={(e) => setNewWorkerData({ ...newWorkerData, city: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Worker Portal Password {editingWorkerId ? <span className="text-slate-400 font-normal">(Optional — leave blank to keep current)</span> : <span className="text-slate-400 font-normal">(Optional)</span>}
                  </label>
                  <input
                    type="password"
                    placeholder={editingWorkerId ? 'Leave blank to keep existing password' : 'Set login password for Worker Portal'}
                    value={newWorkerData.password}
                    onChange={(e) => setNewWorkerData({ ...newWorkerData, password: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                  />
                </div>

                {editingWorkerId && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                      <select
                        value={newWorkerData.status || 'Active'}
                        onChange={(e) => setNewWorkerData({ ...newWorkerData, status: e.target.value })}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 bg-white"
                      >
                        <option value="Active">Active</option>
                        <option value="Busy">Busy</option>
                        <option value="On-Leave">On-Leave</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Active Tasks</label>
                      <input
                        type="number"
                        min="0"
                        value={newWorkerData.activeTasksCount ?? 0}
                        onChange={(e) => setNewWorkerData({ ...newWorkerData, activeTasksCount: e.target.value })}
                        className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
                      />
                    </div>
                  </div>
                )}

                <div className="flex space-x-3 pt-3">
                  <button
                    type="button"
                    onClick={() => { setWorkerModalOpen(false); resetWorkerForm(); }}
                    className="flex-1 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingWorker}
                    className={`flex-1 py-2.5 rounded-xl font-bold text-xs shadow-sm transition-colors cursor-pointer disabled:opacity-50 flex items-center justify-center space-x-1.5 ${
                      editingWorkerId
                        ? 'bg-[#0284C7] hover:bg-[#0369A1] text-white'
                        : 'bg-amber-500 hover:bg-amber-600 text-slate-900'
                    }`}
                  >
                    {submittingWorker ? (
                      <span>Saving...</span>
                    ) : editingWorkerId ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Save Changes</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        <span>Register Worker</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal: Assign Task & Dispatch SMS */}
      <AnimatePresence>
        {assignModalOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 overflow-hidden"
            >
              <div className="flex items-center space-x-3 mb-4">
                <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
                  <Mail className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-800">Assign Worker & Dispatch Email</h3>
                  <p className="text-xs text-slate-500">Assign on-ground worker and send automatic task details via Nodemailer.</p>
                </div>
              </div>

              {selectedComplaintForAssign && (
                <div className="mb-4 p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs space-y-1.5">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-slate-800">
                      #{formatComplaintId(selectedComplaintForAssign)}: {selectedComplaintForAssign.problemType || 'Civic Issue'}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-800">
                      {selectedComplaintForAssign.department || getDepartment(selectedComplaintForAssign.problemType)}
                    </span>
                  </div>
                  <div className="text-slate-500 text-[11px] truncate">
                    📍 {selectedComplaintForAssign.location?.address || selectedComplaintForAssign.locationAddress || 'Location coordinates specified'}
                  </div>
                  <div className="flex items-center space-x-3 text-[11px] text-slate-500">
                    <span>Severity: <strong className="text-slate-700 capitalize">{selectedComplaintForAssign.severity || 'Medium'}</strong></span>
                    <span>Status: <strong className="text-slate-700">{selectedComplaintForAssign.status}</strong></span>
                  </div>
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Select Field Worker</label>
                  {workers.length === 0 ? (
                    <div className="p-3 bg-amber-50 text-amber-800 border border-amber-200 rounded-xl text-xs">
                      No workers found. Please add field workers first in the "Field Workers" tab.
                    </div>
                  ) : (
                    <select
                      value={selectedWorkerId}
                      onChange={(e) => {
                        const wid = e.target.value;
                        setSelectedWorkerId(wid);
                        const w = workers.find(item => (item._id || item.id) === wid);
                        setAssignWorkerEmail(w?.email || '');
                      }}
                      className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 bg-white"
                    >
                      <option value="">-- Choose Worker to Assign --</option>
                      {workers.map(w => {
                        const wid = w._id || w.id;
                        return (
                          <option key={wid} value={wid}>
                            {w.name} ({w.department}) - {w.city} | {w.email || 'No email'} [{w.status}]
                          </option>
                        );
                      })}
                    </select>
                  )}
                </div>

                {selectedWorkerId && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Worker Email (Nodemailer Recipient)</label>
                    <input
                      type="email"
                      required
                      placeholder="worker@example.com"
                      value={assignWorkerEmail}
                      onChange={(e) => setAssignWorkerEmail(e.target.value)}
                      className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 bg-white"
                    />
                  </div>
                )}

                {/* Email Live Preview */}
                <div className="p-3 rounded-xl bg-blue-50/60 border border-blue-200/70 text-xs space-y-1">
                  <div className="flex items-center justify-between text-blue-900 font-bold text-[11px]">
                    <span className="flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-blue-600" />
                      Live Email Dispatch Preview
                    </span>
                    <span className="text-[10px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded font-mono">Nodemailer</span>
                  </div>
                  <div className="p-2.5 bg-white rounded-lg border border-blue-100 font-mono text-[11px] text-slate-700 leading-relaxed shadow-xs">
                    {tr(`Subject: New Task Assigned (#${formatComplaintId(selectedComplaintForAssign)}):`)} {tr(selectedComplaintForAssign?.problemType || 'Civic Issue')} [{tr(selectedComplaintForAssign?.severity || 'Medium')}]<br />
                    {tr('Location:')} {(selectedComplaintForAssign?.location?.address || selectedComplaintForAssign?.locationAddress || tr('Field Location')).slice(0, 45)}<br />
                    {tr('Includes: Google Maps link + Evidence photo')}
                  </div>
                  <p className="text-[10px] text-blue-600/80">
                    {selectedWorkerId ? (
                      <>Email will be sent to <strong>{assignWorkerEmail || 'enter worker email above'}</strong> ({workers.find(w => (w._id || w.id) === selectedWorkerId)?.name})</>
                    ) : (
                      'Select a worker above to dispatch assignment email'
                    )}
                  </p>
                </div>

                <div className="flex space-x-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setAssignModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!selectedWorkerId || !selectedComplaintForAssign) return;
                      const w = workers.find(item => (item._id || item.id) === selectedWorkerId);
                      const cleanPhone = String(w?.phone || '').replace(/[^0-9]/g, '').slice(-10);
                      if (cleanPhone.length !== 10) {
                        toast.error(tr('No phone number registered for this worker'));
                        return;
                      }
                      const msg = `*CIVIC ALERT: New Task Assigned*\n\n` +
                        `👤 *Worker:* ${w?.name}\n` +
                        `⚠️ *Issue:* ${selectedComplaintForAssign.problemType || 'Civic Issue'} (${selectedComplaintForAssign.severity || 'Medium'})\n` +
                        `📍 *Location:* ${selectedComplaintForAssign.location?.address || selectedComplaintForAssign.locationAddress || 'See Portal'}\n` +
                        `🆔 *Task ID:* #${formatComplaintId(selectedComplaintForAssign)}\n\n` +
                        `Please inspect and resolve urgently.`;
                      window.open(`https://wa.me/91${cleanPhone}?text=${encodeURIComponent(msg)}`, '_blank');
                    }}
                    disabled={!selectedWorkerId || !workers.find(item => (item._id || item.id) === selectedWorkerId)?.phone}
                    className="px-3.5 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-white font-bold text-xs shadow-sm transition-colors cursor-pointer disabled:opacity-50 flex items-center justify-center space-x-1"
                    title="Open in WhatsApp"
                  >
                    <span>WhatsApp 💬</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleAssignWorkerSubmit}
                    disabled={!selectedWorkerId || !assignWorkerEmail.trim() || assigningWorker}
                    className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition-colors cursor-pointer disabled:opacity-50 flex items-center justify-center space-x-1.5"
                  >
                    {assigningWorker ? (
                      <span>Sending Email...</span>
                    ) : (
                      <>
                        <Mail className="w-3.5 h-3.5" />
                        <span>Confirm & Email 📧</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
};

export default Admin;
