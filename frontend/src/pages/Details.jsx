import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  getComplaintById,
  upvoteComplaint,
  citizenResolveComplaint,
  updateComplaint,
  deleteComplaint,
  sendComplaintEmail,
  getWorkers,
  assignWorkerToComplaint,
  verifyResolutionEvidence,
} from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import {
  ThumbsUp, MapPin, ArrowLeft, Clock, AlertTriangle, Image as ImageIcon, CheckCircle2,
  Building2, Shield, ShieldCheck, Download, Globe, Heart, X, ChevronLeft, ChevronRight,
  Share2, Maximize2, Copy, Check, FileText, Trophy, Loader2, HardHat, Flag, Mail,
  Trash2, Camera, UploadCloud, MessageSquare
} from 'lucide-react';
import StatusTracker from '../components/StatusTracker';
import TimeboundTimeline from '../components/TimeboundTimeline';
import ResolutionVerificationBanner from '../components/ResolutionVerificationBanner';
import MagneticButton from '../components/MagneticButton';
import TiltCard from '../components/TiltCard';
import html2pdf from 'html2pdf.js';
import exifr from 'exifr';
import { copyToClipboard } from '../utils/clipboard';
import { formatComplaintId } from '../utils/formatters';
import { normalizeComplaintStatus, normalizeComplaintSeverity } from '../utils/complaintConstants';
import { getDepartment, getDepartmentMeta } from '../utils/departments';
import { useComplaintLiveSync, broadcastLocalComplaintUpdate } from '../hooks/useComplaintLiveSync';
import toast from 'react-hot-toast';

const AUTHORITY_LABELS = {
  gram_panchayat: { label: 'Gram Panchayat', icon: '🏡' },
  municipal_council: { label: 'Municipal Council', icon: '🏛️' },
  municipal_corporation: { label: 'Municipal Corporation', icon: '🏢' },
};

const Details = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated, isAdmin } = useAuth();
  const { t } = useLanguage();
  const [complaint, setComplaint] = useState(null);
  const [loading, setLoading] = useState(true);
  const [upvoting, setUpvoting] = useState(false);
  const [hasUpvoted, setHasUpvoted] = useState(false);
  const [showAfterImage, setShowAfterImage] = useState(false);
  const [showLightbox, setShowLightbox] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [burstParticles, setBurstParticles] = useState([]);
  const [copiedId, setCopiedId] = useState(false);
  
  // Citizen Resolve State
  const [showCitizenResolveModal, setShowCitizenResolveModal] = useState(false);
  const [citizenResolveImage, setCitizenResolveImage] = useState(null);
  const [citizenResolveImagePreview, setCitizenResolveImagePreview] = useState(null);
  const [citizenResolveRemarks, setCitizenResolveRemarks] = useState('');
  const [citizenVerifying, setCitizenVerifying] = useState(false);
  const [citizenVerifyResult, setCitizenVerifyResult] = useState(null);
  const [isSubmittingResolve, setIsSubmittingResolve] = useState(false);

  // Admin Moderation & Dispatch State
  const [workers, setWorkers] = useState([]);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [adminModalType, setAdminModalType] = useState(null); // 'resolve' | 'verification' | 'flag' | 'remark'
  const [adminModalTarget, setAdminModalTarget] = useState(null);
  const [adminModalInput, setAdminModalInput] = useState('');
  const [adminResolveFile, setAdminResolveFile] = useState(null);
  const [adminResolvePreview, setAdminResolvePreview] = useState(null);
  const [adminResolveUploading, setAdminResolveUploading] = useState(false);
  const [adminVerifyResult, setAdminVerifyResult] = useState(null);
  const adminResolveInputRef = useRef(null);
  const adminResolveCameraRef = useRef(null);

  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [selectedWorkerId, setSelectedWorkerId] = useState('');
  const [assignWorkerEmail, setAssignWorkerEmail] = useState('');
  const [assigningWorker, setAssigningWorker] = useState(false);

  const pdfRef = useRef();

  // Heart Burst Animation Component
  const HeartBurst = ({ x, y }) => {
    const particles = [...Array(12)].map((_, i) => ({
      id: i,
      angle: (i * 30) * (Math.PI / 180),
      distance: 50 + Math.random() * 50,
      scale: 0.5 + Math.random() * 0.5,
      color: ['#ef4444', '#f472b6', '#fb7185', '#fbbf24'][Math.floor(Math.random() * 4)],
    }));

    return (
      <div className="fixed pointer-events-none z-50" style={{ left: x - 20, top: y - 20 }}>
        {particles.map((p) => (
          <motion.div
            key={p.id}
            initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
            animate={{
              x: Math.cos(p.angle) * p.distance,
              y: Math.sin(p.angle) * p.distance,
              scale: [0, p.scale, 0],
              opacity: [1, 1, 0],
            }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="absolute"
          >
            <Heart className="w-5 h-5 fill-current" style={{ color: p.color }} />
          </motion.div>
        ))}
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: [0, 1.5, 0] }}
          transition={{ duration: 0.5 }}
          className="absolute"
        >
          <Heart className="w-10 h-10 text-red-500 fill-current" />
        </motion.div>
      </div>
    );
  };

  // Image Gallery Lightbox
  const Lightbox = () => {
    const images = [
      { url: complaint?.imageUrl, label: 'Before' },
      ...(complaint?.afterImageUrl ? [{ url: complaint.afterImageUrl, label: 'After' }] : []),
    ].filter(Boolean);

    const nextImage = () => setLightboxIndex((prev) => (prev + 1) % images.length);
    const prevImage = () => setLightboxIndex((prev) => (prev - 1 + images.length) % images.length);

    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 bg-black/95 backdrop-blur-xl flex items-center justify-center"
        onClick={() => setShowLightbox(false)}
      >
        <button
          className="absolute top-6 right-6 p-3 rounded-full bg-white/10 hover:bg-white/20 transition-colors"
          onClick={() => setShowLightbox(false)}
        >
          <X className="w-6 h-6 text-white" />
        </button>

        <motion.div
          key={lightboxIndex}
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="relative max-w-5xl max-h-[80vh] mx-4"
          onClick={(e) => e.stopPropagation()}
        >
          <img
            src={images[lightboxIndex]?.url}
            alt={images[lightboxIndex]?.label}
            className="max-w-full max-h-[80vh] rounded-2xl object-contain"
          />
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 px-4 py-2 bg-black/60 backdrop-blur-md rounded-full text-white text-sm font-medium">
            {images[lightboxIndex]?.label}
          </div>
        </motion.div>

        {images.length > 1 && (
          <>
            <button
              onClick={(e) => { e.stopPropagation(); prevImage(); }}
              className="absolute left-6 top-1/2 -translate-y-1/2 p-3 rounded-full bg-white/10 hover:bg-white/20 transition-colors"
            >
              <ChevronLeft className="w-6 h-6 text-white" />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); nextImage(); }}
              className="absolute right-6 top-1/2 -translate-y-1/2 p-3 rounded-full bg-white/10 hover:bg-white/20 transition-colors"
            >
              <ChevronRight className="w-6 h-6 text-white" />
            </button>
          </>
        )}
      </motion.div>
    );
  };

  const refreshComplaint = useCallback(async () => {
    try {
      const res = await getComplaintById(id);
      setComplaint(res.data);
      if (user && res.data.upvotedBy) {
        setHasUpvoted(res.data.upvotedBy.includes(user.uid));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [id, user]);

  useEffect(() => {
    refreshComplaint();
  }, [refreshComplaint]);

  useComplaintLiveSync({
    enabled: Boolean(id),
    onEvent: (payload) => {
      const eventId = String(payload?.complaintId || payload?.complaint?._id || payload?.complaint?.id || '');
      if (eventId !== String(id)) return;
      if (payload?.type === 'deleted') {
        toast.error('This complaint has been removed.');
        navigate('/dashboard');
        return;
      }
      if (payload?.complaint) {
        setComplaint((prev) => (prev ? { ...prev, ...payload.complaint } : payload.complaint));
      }
    },
    onFocusRefresh: refreshComplaint,
  });

  useEffect(() => {
    if (!isAdmin) return;
    getWorkers()
      .then((res) => setWorkers(Array.isArray(res.data) ? res.data : []))
      .catch((err) => console.error('Failed to load workers:', err));
  }, [isAdmin]);

  // --- Admin Action Handlers ---
  const handleAdminStatusChange = async (newStatus) => {
    if (!complaint) return;
    const currentNorm = normalizeComplaintStatus(complaint.status);
    if (currentNorm === newStatus) return;

    if (newStatus === 'Resolved') {
      setAdminModalTarget({ newStatus });
      setAdminModalType('resolve');
      setAdminModalInput('');
      setAdminResolveFile(null);
      setAdminResolvePreview(null);
      setAdminVerifyResult(null);
      setAdminModalOpen(true);
      return;
    }

    try {
      const res = await updateComplaint(id, { status: newStatus });
      setComplaint(res.data);
      broadcastLocalComplaintUpdate({ type: 'updated', source: 'admin', complaintId: id, complaint: res.data });
      toast.success(`Status updated to ${newStatus}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update status');
    }
  };

  const openAdminVerificationModal = (newVerification) => {
    setAdminModalTarget({ newVerification });
    setAdminModalType('verification');
    setAdminModalInput('');
    setAdminModalOpen(true);
  };

  const openAdminFlagModal = () => {
    const alreadyFlagged = complaint?.spamStatus === 'flagged' || complaint?.verificationStatus === 'Suspicious';
    setAdminModalTarget({ alreadyFlagged });
    setAdminModalType('flag');
    setAdminModalInput(complaint?.flagReason || '');
    setAdminModalOpen(true);
  };

  const openAdminRemarkModal = () => {
    setAdminModalTarget({});
    setAdminModalType('remark');
    setAdminModalInput('');
    setAdminModalOpen(true);
  };

  const handleAdminUnflag = async () => {
    try {
      const res = await updateComplaint(id, {
        spamStatus: 'clean',
        verificationStatus: 'Pending',
        flagReason: '',
        adminRemarks: 'Unflagged by admin',
      });
      setComplaint(res.data);
      broadcastLocalComplaintUpdate({ type: 'updated', source: 'admin', complaintId: id, complaint: res.data });
      setAdminModalOpen(false);
      toast.success('Complaint removed from Flagged Queue');
    } catch {
      toast.error('Failed to unflag complaint');
    }
  };

  const handleAdminResolveFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    setAdminResolveFile(file);
    setAdminResolvePreview(URL.createObjectURL(file));
    setAdminVerifyResult(null);
    setAdminResolveUploading(true);
    try {
      const verifyRes = await verifyResolutionEvidence(id, file);
      setAdminVerifyResult(verifyRes.data);
      if (verifyRes.data?.verified) {
        toast.success('Resolution evidence verified ✅');
      } else {
        toast.error(verifyRes.data?.reason || 'Uploaded evidence failed verification');
      }
    } catch (err) {
      const errMsg = err.response?.data?.reason || err.response?.data?.message || 'Failed to verify resolution image';
      setAdminVerifyResult({
        verified: false,
        verdict: 'VERIFICATION_ERROR',
        reason: errMsg,
        checks: { isNotDuplicate: false, isAuthenticPhoto: false, isRelevantScene: false, isIssueResolved: false },
      });
      toast.error(errMsg);
    } finally {
      setAdminResolveUploading(false);
    }
  };

  const submitAdminModal = async () => {
    try {
      if (adminModalType === 'resolve') {
        if (adminResolveFile && (!adminVerifyResult || !adminVerifyResult.verified)) {
          toast.error('Please upload a valid, verified resolution photo or remove the rejected photo.');
          return;
        }
        const payload = {
          status: 'Resolved',
          afterImageUrl: adminVerifyResult?.afterImageUrl || '',
        };
        if (adminVerifyResult?.verified) {
          payload.afterImageHash = adminVerifyResult.afterImageHash || '';
          payload.afterImageFingerprint = adminVerifyResult.afterImageFingerprint || '';
          payload.resolutionVerification = {
            verified: true,
            verdict: adminVerifyResult.verdict,
            summary: adminVerifyResult.summary,
            checks: adminVerifyResult.checks,
            metrics: adminVerifyResult.metrics,
            checkedAt: adminVerifyResult.checkedAt || new Date().toISOString(),
          };
        }
        const res = await updateComplaint(id, payload);
        setComplaint(res.data);
        broadcastLocalComplaintUpdate({ type: 'updated', source: 'admin', complaintId: id, complaint: res.data });
        setAdminResolveFile(null);
        setAdminResolvePreview(null);
        setAdminVerifyResult(null);
        toast.success('Issue marked as Resolved ✅');
      } else if (adminModalType === 'verification') {
        const updates = {
          verificationStatus: adminModalTarget.newVerification,
          adminRemarks: adminModalInput || `Verification status overridden to ${adminModalTarget.newVerification}`,
        };
        if (adminModalTarget.newVerification === 'Approved manually') {
          updates.spamStatus = 'clean';
          updates.flagReason = '';
        }
        const res = await updateComplaint(id, updates);
        setComplaint(res.data);
        broadcastLocalComplaintUpdate({ type: 'updated', source: 'admin', complaintId: id, complaint: res.data });
        toast.success('Verification updated');
      } else if (adminModalType === 'flag') {
        const reason = adminModalInput.trim() || 'Flagged by admin for review';
        const res = await updateComplaint(id, {
          spamStatus: 'flagged',
          verificationStatus: 'Suspicious',
          flagReason: reason,
          adminRemarks: reason,
        });
        setComplaint(res.data);
        broadcastLocalComplaintUpdate({ type: 'updated', source: 'admin', complaintId: id, complaint: res.data });
        toast.success('Complaint moved to Flagged Queue 🚩');
      } else if (adminModalType === 'remark') {
        if (!adminModalInput.trim()) {
          toast.error('Please enter a remark');
          return;
        }
        const res = await updateComplaint(id, {
          adminRemarks: adminModalInput.trim(),
        });
        setComplaint(res.data);
        broadcastLocalComplaintUpdate({ type: 'updated', source: 'admin', complaintId: id, complaint: res.data });
        toast.success('Remark added to timeline!');
      }
      setAdminModalOpen(false);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to process action');
    }
  };

  const handleOpenAssignModal = () => {
    if (!complaint) return;
    const existingWorkerId =
      typeof complaint.assignedWorker === 'object' && complaint.assignedWorker !== null
        ? (complaint.assignedWorker._id || complaint.assignedWorker.id || '')
        : (complaint.assignedWorker || '');
    const matched = workers.find((w) => (w._id || w.id) === existingWorkerId);
    setSelectedWorkerId(matched ? (matched._id || matched.id) : '');
    setAssignWorkerEmail(complaint.assignedWorkerEmail || matched?.email || '');
    setAssignModalOpen(true);
  };

  const handleAssignWorkerSubmit = async (e) => {
    e?.preventDefault?.();
    if (!selectedWorkerId || !complaint) {
      toast.error('Please select a worker to assign');
      return;
    }
    const chosenWorker = workers.find((w) => (w._id || w.id) === selectedWorkerId);
    const targetEmail = (assignWorkerEmail || chosenWorker?.email || '').trim();
    if (!targetEmail) {
      toast.error("Please enter the worker's email address");
      return;
    }

    setAssigningWorker(true);
    try {
      const res = await assignWorkerToComplaint(complaint.id || complaint._id, selectedWorkerId, targetEmail);
      const emailResult = res.data?.emailResult || res.data?.smsResult;
      if (emailResult?.success) {
        toast.success(`Assigned to ${chosenWorker?.name || 'Worker'}! Task email sent to ${targetEmail} 📧`, { duration: 6000 });
      } else {
        toast.error(`Assigned, but email failed: ${emailResult?.message || 'Email error'}`, { duration: 6000 });
      }
      if (res.data?.complaint) {
        broadcastLocalComplaintUpdate({
          type: 'assigned',
          source: 'admin',
          complaintId: complaint.id || complaint._id,
          complaint: res.data.complaint,
        });
      }
      setAssignModalOpen(false);
      await refreshComplaint();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to assign worker');
    } finally {
      setAssigningWorker(false);
    }
  };

  const handleAdminSendEmail = async () => {
    if (!complaint) return;
    let targetEmail = complaint.userEmail;
    if (!targetEmail) {
      targetEmail = window.prompt('No user email is associated with this complaint. Enter an email address to send the resolution to:');
      if (!targetEmail) return;
    } else if (!window.confirm(`Send resolution email to ${targetEmail}?`)) {
      return;
    }

    toast.loading('Sending email...', { id: 'details-email-toast' });
    try {
      await sendComplaintEmail(complaint.id || complaint._id, { emailType: 'resolved', targetEmail });
      toast.success(`Email sent successfully to ${targetEmail}!`, { id: 'details-email-toast' });
    } catch {
      toast.error('Failed to send email', { id: 'details-email-toast' });
    }
  };

  const handleAdminDelete = async () => {
    if (!window.confirm('Delete this complaint? This cannot be undone.')) return;
    try {
      await deleteComplaint(id);
      broadcastLocalComplaintUpdate({ type: 'deleted', source: 'admin', complaintId: id });
      toast.success('Complaint deleted successfully');
      navigate('/admin');
    } catch {
      toast.error('Failed to delete complaint');
    }
  };

  const handleUpvote = async (e) => {
    if (upvoting) return;
    if (!isAuthenticated) {
      alert('Please login to upvote!');
      return;
    }
    
    // Trigger heart burst animation at click position
    if (e && !hasUpvoted) {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const id = Date.now();
      setBurstParticles((prev) => [...prev, { id, x, y }]);
      setTimeout(() => {
        setBurstParticles((prev) => prev.filter((p) => p.id !== id));
      }, 1000);
    }
    
    setUpvoting(true);
    try {
      const res = await upvoteComplaint(id, user.uid);
      setComplaint(res.data);
      broadcastLocalComplaintUpdate({ type: 'updated', source: 'citizen', complaintId: id, complaint: res.data });
      if (res.data.upvotedBy) {
        setHasUpvoted(res.data.upvotedBy.includes(user.uid));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setUpvoting(false);
    }
  };

  const handleCitizenResolveFileChange = async (file) => {
    if (!file || !file.type.startsWith('image/')) return;
    setCitizenResolveImage(file);
    setCitizenResolveImagePreview(URL.createObjectURL(file));
    setCitizenVerifyResult(null);
    setCitizenVerifying(true);
    try {
      const verifyRes = await verifyResolutionEvidence(id, file);
      setCitizenVerifyResult(verifyRes.data);
      if (verifyRes.data?.verified) {
        toast.success('Resolution photo verified ✅');
      } else {
        toast.error(verifyRes.data?.reason || 'Proof photo failed verification');
      }
    } catch (err) {
      const errMsg = err.response?.data?.reason || err.response?.data?.message || 'Failed to verify proof image';
      setCitizenVerifyResult({
        verified: false,
        verdict: 'VERIFICATION_ERROR',
        reason: errMsg,
        checks: { isNotDuplicate: false, isAuthenticPhoto: false, isRelevantScene: false, isIssueResolved: false },
      });
      toast.error(errMsg);
    } finally {
      setCitizenVerifying(false);
    }
  };

  const handleCitizenResolve = async () => {
    if (!citizenResolveImage || !citizenVerifyResult?.verified) {
      toast.error("Please upload a verified resolution proof image.");
      return;
    }
    if (!citizenResolveRemarks.trim()) {
      toast.error("Please add some remarks about how it was solved.");
      return;
    }

    setIsSubmittingResolve(true);
    try {
      toast.loading("Updating resolution...", { id: "resolveUpload" });
      const res = await citizenResolveComplaint(id, {
        proofImageUrl: citizenVerifyResult.afterImageUrl,
        afterImageHash: citizenVerifyResult.afterImageHash || '',
        afterImageFingerprint: citizenVerifyResult.afterImageFingerprint || '',
        resolutionVerification: {
          verified: true,
          verdict: citizenVerifyResult.verdict,
          summary: citizenVerifyResult.summary,
          checks: citizenVerifyResult.checks,
          metrics: citizenVerifyResult.metrics,
          checkedAt: citizenVerifyResult.checkedAt || new Date().toISOString(),
        },
        remarks: citizenResolveRemarks
      });

      toast.success("Thank you! You are a Community Hero!", { id: "resolveUpload" });
      setComplaint(res.data);
      broadcastLocalComplaintUpdate({ type: 'updated', source: 'citizen', complaintId: id, complaint: res.data });
      setShowCitizenResolveModal(false);
      setCitizenResolveImage(null);
      setCitizenResolveImagePreview(null);
      setCitizenVerifyResult(null);
      setCitizenResolveRemarks('');
    } catch (error) {
      console.error(error);
      toast.error(error.response?.data?.message || "Failed to mark as resolved.", { id: "resolveUpload" });
    } finally {
      setIsSubmittingResolve(false);
    }
  };

  const downloadPDF = () => {
    const element = pdfRef.current;
    if (!element) return;
    
    element.style.position = 'static';
    element.style.left = '0';
    element.style.opacity = '1';
    
    html2pdf().from(element).set({
      margin: [0.75, 0.75, 0.75, 0.75],
      filename: `Complaint_${complaint?.problemType || 'Report'}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, logging: false },
      jsPDF: { unit: 'in', format: 'a4', orientation: 'portrait' }
    }).save().then(() => {
      element.style.position = 'absolute';
      element.style.left = '-9999px';
      element.style.opacity = '0';
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center pt-8 text-[#0284C7]">
        <div className="w-10 h-10 border-3 border-[#0284C7] border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!complaint) {
    return (
      <div className="min-h-screen pt-8 px-6 text-center text-[#0F172A]">
        <h2 className="text-xl font-bold bg-white p-8 rounded-2xl border border-[#E5E7EB] shadow-xs inline-block">Complaint Not Found</h2>
      </div>
    );
  }

  const hasAfterImage = complaint.status === 'Resolved' && complaint.afterImageUrl;
  const authorityLabel = AUTHORITY_LABELS[complaint.authorityType] || AUTHORITY_LABELS.municipal_corporation;

  return (
    <div className="min-h-screen pt-6 sm:pt-8 pb-20 px-4 sm:px-6 max-w-6xl mx-auto">
      {/* Lightbox */}
      <AnimatePresence>
        {showLightbox && <Lightbox />}
      </AnimatePresence>
      
      {/* Heart Burst Particles */}
      {burstParticles.map((p) => (
        <HeartBurst key={p.id} x={p.x} y={p.y} />
      ))}
      {/* Hidden PDF Container */}
      <div
        ref={pdfRef}
        style={{
          position: 'absolute',
          left: '-9999px',
          opacity: 0,
          backgroundColor: '#ffffff',
          color: '#000000',
          fontFamily: 'Georgia, "Times New Roman", serif',
          width: '7.5in',
          padding: '40px 50px',
          lineHeight: '1.8',
          fontSize: '13px',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: '30px', borderBottom: '2px solid #333', paddingBottom: '15px' }}>
          <h2 style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '5px', color: '#1a1a1a' }}>FORMAL COMPLAINT</h2>
          <p style={{ fontSize: '11px', color: '#666' }}>Civic Issue Report — Smart Civic Reporter</p>
        </div>
        
        <div style={{ whiteSpace: 'pre-wrap', marginBottom: '25px', fontSize: '13px', lineHeight: '1.8' }}>
          {complaint.formalLetter || complaint.description || 'No complaint letter available.'}
        </div>

        {complaint.translatedLetter && (
          <div style={{ borderTop: '1px solid #ccc', marginTop: '30px', paddingTop: '20px' }}>
            <p style={{ fontSize: '11px', color: '#888', fontWeight: 'bold', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '1px' }}>
              Translated Version
            </p>
            <div style={{ whiteSpace: 'pre-wrap', fontSize: '13px', lineHeight: '1.8' }}>
              {complaint.translatedLetter}
            </div>
          </div>
        )}

        <div style={{ marginTop: '30px', borderTop: '1px solid #ddd', paddingTop: '15px', fontSize: '10px', color: '#999' }}>
          <p>Date: {new Date(complaint.createdAt).toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
          {complaint.authorityBody && <p>Authority: {complaint.authorityBody}</p>}
          <p>Location: {complaint.locationAddress || 'Not specified'}</p>
          <p>Generated by Smart Civic Reporter</p>
        </div>
      </div>

      {/* Top Header & Actions Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <div className="flex flex-wrap items-center gap-2.5">
          <MagneticButton strength={0.1}>
            <motion.button 
              onClick={() => navigate(-1)}
              className="flex items-center gap-1.5 text-[#4B5563] hover:text-[#0284C7] transition-colors group px-3.5 py-1.5 rounded-xl bg-white border border-[#E5E7EB] shadow-xs hover:border-[#BAE6FD] hover:bg-[#F0F9FF] text-xs font-semibold cursor-pointer"
              whileHover={{ x: -2 }}
              whileTap={{ scale: 0.98 }}
            >
              <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
              <span>{t('details_back')}</span>
            </motion.button>
          </MagneticButton>

          {/* Complaint ID */}
          <button 
            type="button"
            onClick={async () => {
              const ok = await copyToClipboard('#' + formatComplaintId(complaint));
              if (ok) {
                setCopiedId(true);
                toast.success('Complaint ID copied!');
                setTimeout(() => setCopiedId(false), 2000);
              } else {
                toast.error('Failed to copy Complaint ID.');
              }
            }}
            className="flex items-center gap-1.5 bg-[#F0F9FF] hover:bg-[#E0F2FE] px-3 py-1.5 rounded-xl border border-[#BAE6FD] transition-colors group cursor-pointer"
            title="Click to copy Complaint ID"
          >
            <span className="font-mono text-xs font-bold text-[#0284C7]">#{formatComplaintId(complaint)}</span>
            {copiedId ? (
              <Check className="w-3.5 h-3.5 text-[#16A34A]" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-[#0284C7]" />
            )}
          </button>

          {/* Severity Badge */}
          {(() => {
            const normSev = normalizeComplaintSeverity(complaint.severity);
            return (
              <span className={`px-2.5 py-1 text-xs font-semibold rounded-lg border shadow-2xs ${
                normSev === 'High' 
                  ? 'bg-rose-50 text-rose-700 border-rose-200' 
                  : normSev === 'Medium'
                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
              }`}>
                {normSev} {t('details_priority')}
              </span>
            );
          })()}

          {/* Status Badge */}
          {(() => {
            const normStatus = normalizeComplaintStatus(complaint.status);
            return (
              <span className={`px-2.5 py-1 text-xs font-semibold rounded-lg border shadow-2xs ${
                normStatus === 'Resolved'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : normStatus === 'Approved'
                    ? 'bg-teal-50 text-teal-700 border-teal-200'
                    : normStatus === 'Assigned'
                      ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                      : normStatus === 'Rejected'
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : normStatus === 'In Progress'
                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                          : 'bg-sky-50 text-sky-700 border-sky-200'
              }`}>
                {normStatus}
              </span>
            );
          })()}
        </div>

        {/* Right side: Quick Download PDF */}
        <div className="flex items-center gap-2">
          <button 
            onClick={downloadPDF}
            className="flex items-center gap-1.5 bg-white hover:bg-[#F0F9FF] px-3.5 py-1.5 rounded-xl text-xs font-semibold text-[#0284C7] transition-all border border-[#E5E7EB] hover:border-[#BAE6FD] shadow-xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t('details_download_pdf')}</span>
          </button>
        </div>
      </div>

      {/* Admin Controls & Moderation Bar (Visible for Admins) */}
      {isAdmin && (() => {
        const normStatus = normalizeComplaintStatus(complaint.status);
        const isFlagged = complaint.spamStatus === 'flagged' || complaint.verificationStatus === 'Suspicious';
        const deptName = complaint.department || getDepartment(complaint.problemType);
        const deptMeta = getDepartmentMeta(deptName);
        return (
          <div className="mb-6 bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 shadow-xs space-y-4">
            {/* Header + Action Buttons */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3.5 border-b border-[#F1F5F9]">
              <div className="flex items-center gap-2 text-xs font-bold text-[#0F172A]">
                <ShieldCheck className="w-4 h-4 text-[#0284C7]" />
                <span>Admin Moderation & Dispatch Controls</span>
              </div>

              {/* All Moderator Action Buttons */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleOpenAssignModal}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#EEF2FF] text-[#4F46E5] border border-[#C7D2FE] hover:bg-[#4F46E5] hover:text-white rounded-xl text-xs font-semibold transition-all cursor-pointer shadow-2xs"
                  title={complaint.assignedWorkerName ? `Assigned to ${complaint.assignedWorkerName} - Click to Reassign` : 'Assign Worker & Dispatch Email'}
                >
                  <HardHat className="w-3.5 h-3.5" />
                  <span>{complaint.assignedWorkerName ? 'Reassign Worker' : 'Assign Worker'}</span>
                </button>

                <button
                  type="button"
                  onClick={openAdminFlagModal}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 border rounded-xl text-xs font-semibold transition-all cursor-pointer shadow-2xs ${
                    isFlagged
                      ? 'bg-[#EA580C] text-white border-[#EA580C] hover:bg-[#C2410C]'
                      : 'bg-[#FFFBEB] text-[#D97706] border-[#FDE68A] hover:bg-[#D97706] hover:text-white'
                  }`}
                  title={isFlagged ? 'Flagged in Queue (Click to edit or unflag)' : 'Flag Complaint to Queue'}
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span>{isFlagged ? 'Flagged' : 'Flag'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleAdminSendEmail}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#F0FDF4] text-[#16A34A] border border-[#BBF7D0] hover:bg-[#16A34A] hover:text-white rounded-xl text-xs font-semibold transition-all cursor-pointer shadow-2xs"
                  title="Send Resolution Email"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Send Email</span>
                </button>

                <button
                  type="button"
                  onClick={openAdminRemarkModal}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#F8FAFC] text-[#334155] border border-[#E2E8F0] hover:bg-[#0F172A] hover:text-white rounded-xl text-xs font-semibold transition-all cursor-pointer shadow-2xs"
                  title="Add Timeline Remark"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Add Remark</span>
                </button>

                <button
                  type="button"
                  onClick={downloadPDF}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#F0F9FF] text-[#0284C7] border border-[#BAE6FD] hover:bg-[#0284C7] hover:text-white rounded-xl text-xs font-semibold transition-all cursor-pointer shadow-2xs"
                  title="Download PDF Docket"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>PDF</span>
                </button>

                <button
                  type="button"
                  onClick={handleAdminDelete}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#FFF1F2] text-[#E11D48] border border-[#FECDD3] hover:bg-[#E11D48] hover:text-white rounded-xl text-xs font-semibold transition-all cursor-pointer shadow-2xs"
                  title="Delete Complaint"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              </div>
            </div>

            {/* 3-Column Overview & Controls: AI Validation | Status & Worker | Department */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {/* Column 1: AI Validation */}
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3 flex flex-col items-center justify-center text-center space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  AI Validation
                </span>
                <span className={`text-xs px-3 py-1 rounded-full font-bold ${
                  complaint.verificationStatus === 'Approved manually' || complaint.verificationStatus === 'Verified'
                    ? 'bg-[#F0FDF4] text-[#16A34A] border border-[#BBF7D0]'
                    : complaint.verificationStatus === 'Rejected manually' || complaint.verificationStatus === 'Rejected' || complaint.verificationStatus === 'Spam'
                      ? 'bg-[#FFF1F2] text-[#E11D48] border border-[#FECDD3]'
                      : complaint.verificationStatus === 'Suspicious'
                        ? 'bg-[#FFFBEB] text-[#D97706] border border-[#FDE68A]'
                        : 'bg-white text-[#64748B] border border-[#E2E8F0]'
                }`}>
                  {complaint.verificationStatus || 'Pending'}
                </span>
                <div className="flex items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => openAdminVerificationModal('Approved manually')}
                    title="Approve manually (syncs status)"
                    className="p-1.5 bg-white hover:bg-[#F0FDF4] text-emerald-600 rounded-lg border border-[#E2E8F0] hover:border-[#BBF7D0] transition cursor-pointer shadow-2xs"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openAdminVerificationModal('Rejected manually')}
                    title="Reject manually (syncs status)"
                    className="p-1.5 bg-white hover:bg-[#FFF1F2] text-rose-600 rounded-lg border border-[#E2E8F0] hover:border-[#FECDD3] transition cursor-pointer shadow-2xs"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Column 2: Status & Assigned Worker */}
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3 flex flex-col items-center justify-center text-center space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Status
                </span>
                <select
                  value={normStatus}
                  onChange={(e) => handleAdminStatusChange(e.target.value)}
                  className={`text-xs font-bold rounded-xl px-3.5 py-1.5 outline-none cursor-pointer border shadow-2xs transition-all ${
                    normStatus === 'Resolved'
                      ? 'bg-[#F0FDF4] text-[#166534] border-[#BBF7D0]'
                      : normStatus === 'Approved'
                        ? 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]'
                        : normStatus === 'In Progress'
                          ? 'bg-[#F0F9FF] text-[#0369A1] border-[#BAE6FD]'
                          : normStatus === 'Assigned'
                            ? 'bg-[#EEF2FF] text-[#4F46E5] border-[#C7D2FE]'
                            : normStatus === 'Rejected'
                              ? 'bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]'
                              : 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]'
                  }`}
                >
                  <option value="Pending" className="bg-white text-[#92400E]">Pending</option>
                  <option value="Approved" className="bg-white text-[#047857]">Approved</option>
                  <option value="Assigned" className="bg-white text-[#4F46E5]">Assigned</option>
                  <option value="In Progress" className="bg-white text-[#0369A1]">In Progress</option>
                  <option value="Resolved" className="bg-white text-[#166534]">Resolved</option>
                  <option value="Rejected" className="bg-white text-[#BE123C]">Rejected</option>
                </select>
                {complaint.assignedWorkerName ? (
                  <span
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 rounded-full"
                    title={complaint.assignedWorkerPhone ? `Worker Phone: +91 ${complaint.assignedWorkerPhone}` : undefined}
                  >
                    <HardHat className="w-3 h-3" />
                    <span>{complaint.assignedWorkerName}</span>
                  </span>
                ) : (
                  <span className="text-[11px] text-[#94A3B8]">No worker assigned</span>
                )}
              </div>

              {/* Column 3: Department */}
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3 flex flex-col items-center justify-center text-center space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Department
                </span>
                <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-lg ${deptMeta.bg} ${deptMeta.text} border ${deptMeta.border}`}>
                  <span>{deptMeta.icon}</span>
                  <span>{deptName.replace(' Department', '')}</span>
                </span>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Balanced 2-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        
        {/* Left Column: Visual Evidence + Municipal Routing Desk + Community Actions */}
        <div className="space-y-5">
          
          {/* Visual Evidence Card */}
          <motion.div 
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="rounded-2xl overflow-hidden bg-white border border-[#E5E7EB] p-3 shadow-xs"
          >
            {/* Image Toggle Tabs (Before / After) */}
            {hasAfterImage && (
              <div className="flex rounded-xl overflow-hidden p-1 mb-2.5 bg-[#F3F4F6]">
                <div className="flex space-x-1 flex-1">
                  <button 
                    onClick={() => setShowAfterImage(false)}
                    className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      !showAfterImage 
                        ? 'bg-white text-[#0284C7] shadow-xs border border-[#E5E7EB]' 
                        : 'text-[#6B7280] hover:text-[#0F172A]'
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>{t('details_before')}</span>
                  </button>
                  <button 
                    onClick={() => setShowAfterImage(true)}
                    className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      showAfterImage 
                        ? 'bg-white text-[#16A34A] shadow-xs border border-[#E5E7EB]' 
                        : 'text-[#6B7280] hover:text-[#0F172A]'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{t('details_after')}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Main Image Container */}
            <div 
              className="relative aspect-[16/10] max-h-[360px] w-full bg-[#F3F4F6] rounded-xl overflow-hidden group cursor-zoom-in border border-[#E5E7EB]"
              onClick={() => setShowLightbox(true)}
            >
              <motion.div
                key={showAfterImage ? 'after' : 'before'}
                initial={{ opacity: 0, scale: 1.01 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.2 }}
                className="absolute inset-0"
              >
                <img 
                  src={showAfterImage ? complaint.afterImageUrl : complaint.imageUrl} 
                  alt="Civic Evidence" 
                  className="w-full h-full object-cover"
                />
              </motion.div>
              
              {/* Hover Overlay */}
              <div className="absolute inset-0 bg-black/30 backdrop-blur-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <div className="flex items-center gap-2 px-4 py-2 bg-white/90 backdrop-blur-md rounded-full text-[#0F172A] text-xs font-bold shadow-md">
                  <Maximize2 className="w-4 h-4 text-[#0284C7]" />
                  <span>{t('details_enlarge')}</span>
                </div>
              </div>
            </div>

            {/* Thumbnail Strip */}
            {hasAfterImage && (
              <div className="space-y-2 mt-2.5 px-0.5">
                <div className="flex gap-2">
                  {[complaint.imageUrl, complaint.afterImageUrl].map((img, idx) => (
                    <button
                      key={idx}
                      onClick={() => setShowAfterImage(idx === 1)}
                      className={`relative w-16 h-16 rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                        showAfterImage === (idx === 1) 
                          ? 'border-[#0284C7] ring-2 ring-[#BAE6FD]' 
                          : 'border-[#E5E7EB] opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img src={img} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
                {complaint.resolutionVerification?.verified && (
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] text-[11px] text-[#166534]">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                    <span className="truncate font-medium">
                      {complaint.resolutionVerification.summary || 'AI-verified resolution evidence'}
                    </span>
                  </div>
                )}
              </div>
            )}
          </motion.div>

          {/* Authority, Department & Location Cards */}
          <div className="bg-white rounded-2xl border border-[#E5E7EB] p-4 shadow-xs space-y-3">
            <h4 className="text-xs font-bold text-[#6B7280] uppercase tracking-wider">
              {t('details_ward_desk')}
            </h4>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {complaint.authorityBody && (
                <div className="flex items-center gap-2.5 p-3 bg-[#F0F9FF] border border-[#BAE6FD] rounded-xl">
                  <div className="w-8 h-8 rounded-lg bg-white border border-[#BAE6FD] flex items-center justify-center text-lg shrink-0">
                    {authorityLabel.icon}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] text-[#0284C7] font-semibold uppercase tracking-wider">{t('details_authority')}</p>
                    <p className="text-xs font-bold text-[#0F172A] truncate">{complaint.authorityBody}</p>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2.5 p-3 bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl">
                <div className="w-8 h-8 rounded-lg bg-white border border-[#E5E7EB] flex items-center justify-center shrink-0">
                  <Building2 className="w-4 h-4 text-[#0284C7]" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] text-[#6B7280] font-semibold uppercase tracking-wider">{t('details_department')}</p>
                  <p className="text-xs font-bold text-[#0F172A] truncate">{complaint.department || getDepartment(complaint.problemType)}</p>
                </div>
              </div>
            </div>

            {/* Location Address */}
            <div className="flex items-start gap-2 pt-2 border-t border-[#F3F4F6] text-xs text-[#4B5563]">
              <MapPin className="w-4 h-4 text-[#0284C7] shrink-0 mt-0.5" />
              <span className="leading-relaxed">
                <strong className="text-[#0F172A]">{t('details_location')}</strong> {complaint.locationAddress || 'Ward Coordinates recorded'}
              </span>
            </div>
          </div>

          {/* Upvote Support & Community Resolution Actions */}
          <div className="space-y-3">
            {/* Upvote Support Section */}
            <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-xs p-4 flex items-center justify-between gap-3">
              <div>
                <p className="font-bold text-xs text-[#0F172A] flex items-center gap-1.5">
                  <Heart className="w-4 h-4 text-[#EF4444] fill-current" />
                  <span>{t('details_support_title')}</span>
                </p>
                <p className="text-[11px] text-[#6B7280] mt-0.5">
                  {hasUpvoted ? t('details_support_active') : t('details_support_desc')}
                </p>
              </div>
              
              <button 
                onClick={handleUpvote}
                disabled={upvoting}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold text-xs transition-all shadow-xs shrink-0 cursor-pointer ${
                  hasUpvoted 
                    ? 'bg-[#16A34A] text-white' 
                    : 'bg-[#0284C7] hover:bg-[#0369A1] text-white'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${hasUpvoted ? 'fill-current' : ''}`} />
                <span>{hasUpvoted ? t('details_supported') : t('details_support_btn')}</span>
                <span className="bg-white/20 px-1.5 py-0.5 rounded text-[10px] font-mono">{complaint.upvotes || 0}</span>
              </button>
            </div>

            {/* Citizen Resolution Badge & Button Section */}
            <div>
              {complaint.status === "Resolved" || complaint.status === "RESOLVED" ? (
                complaint.resolvedByType === "Citizen" ? (
                  <div className="bg-[#FFFBEB] rounded-2xl border border-[#FDE68A] p-4 flex items-center gap-3 shadow-xs">
                    <div className="w-9 h-9 bg-white border border-[#FDE68A] rounded-full flex items-center justify-center shrink-0">
                      <Trophy className="w-4 h-4 text-[#D97706]" />
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-[#92400E]">{t('details_hero_title')}</h3>
                      <p className="text-xs text-[#B45309]">
                        <strong>{complaint.resolvedByUserName}</strong> {t('details_hero_sub')}
                      </p>
                      {complaint.resolutionRemarks && (
                        <p className="text-[11px] text-[#92400E] mt-1 italic">"{complaint.resolutionRemarks}"</p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="bg-[#F0FDF4] rounded-2xl border border-[#BBF7D0] p-4 flex items-center gap-3 shadow-xs">
                    <div className="w-9 h-9 bg-white border border-[#BBF7D0] rounded-full flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-[#166534]">{t('details_hero_auth')}</h3>
                      <p className="text-xs text-[#15803D]">{t('details_hero_auth_desc')}</p>
                    </div>
                  </div>
                )
              ) : (
                <div className="bg-[#F0F9FF] rounded-2xl border border-[#BAE6FD] p-4 flex items-center justify-between gap-3 shadow-xs">
                  <div>
                    <p className="font-bold text-xs text-[#0F172A] flex items-center gap-1.5">
                      <Trophy className="w-4 h-4 text-[#0284C7]" />
                      <span>{t('details_did_you_solve')}</span>
                    </p>
                    <p className="text-[11px] text-[#0369A1] mt-0.5">
                      {t('details_did_you_solve_desc')}
                    </p>
                  </div>
                  <button 
                    onClick={() => {
                      if (!isAuthenticated) return toast.error("Please login first!");
                      setShowCitizenResolveModal(true);
                    }}
                    className="px-3.5 py-2 bg-[#0284C7] hover:bg-[#0369A1] text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{t('details_claim_btn')}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Title + Status Tracker + Formal Petition Letter */}
        <div className="space-y-5">
          
          {/* Issue Header & Timeline Card */}
          <div className="bg-white rounded-2xl border border-[#E5E7EB] p-5 shadow-xs space-y-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B7280] mb-2">
                <span className="font-semibold text-[#0284C7] bg-[#F0F9FF] border border-[#BAE6FD] px-2 py-0.5 rounded-md uppercase tracking-wider text-[10px]">
                  {complaint.problemType || 'Civic Issue'}
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3 text-[#9CA3AF]" />
                  {new Date(complaint.createdAt).toLocaleDateString()}
                </span>
                {complaint.userName && (
                  <>
                    <span>•</span>
                    <span className="font-medium text-[#334155]">Reported by {complaint.userName}</span>
                  </>
                )}
              </div>

              <h1 className="text-xl sm:text-2xl font-extrabold text-[#0F172A] leading-tight">
                {complaint.problemType}
              </h1>
            </div>

            {/* Status Timeline & Timebound SLA Timeline */}
            <div className="pt-3 border-t border-[#F3F4F6] space-y-4">
              <div>
                <p className="text-[11px] font-bold text-[#6B7280] uppercase tracking-wider mb-2.5">
                  {t('details_lifecycle')}
                </p>
                <StatusTracker status={complaint.status} />
              </div>

              <TimeboundTimeline complaint={complaint} />
            </div>
          </div>

          {/* Formal Complaint Letter / RTI Grievance Petition */}
          <div className="bg-white rounded-2xl border border-[#E5E7EB] p-5 shadow-xs space-y-3.5">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#0284C7]" />
                <h3 className="text-xs font-bold text-[#0F172A] uppercase tracking-wider">
                  {t('details_letter_title')}
                </h3>
              </div>
              <button 
                onClick={downloadPDF}
                className="flex items-center gap-1.5 text-xs font-semibold text-[#0284C7] hover:text-[#0369A1] transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
            </div>

            {/* Letter Paper Box with nice readable scroll if long */}
            <div className="bg-[#F9FAFB] rounded-xl border border-[#E5E7EB] border-l-4 border-l-[#0284C7] p-4 text-[#334155] leading-relaxed max-h-[380px] overflow-y-auto">
              <div className="font-serif text-xs sm:text-sm whitespace-pre-wrap">
                {complaint.formalLetter || complaint.description || t('details_no_letter')}
              </div>
            </div>

            {/* Translated Letter (if present) */}
            {complaint.translatedLetter && (
              <div className="pt-2 border-t border-[#F3F4F6]">
                <h4 className="text-xs font-bold flex items-center gap-1.5 text-[#0F172A] uppercase tracking-wider mb-2">
                  <Globe className="w-3.5 h-3.5 text-[#0284C7]" />
                  <span>{t('details_translated_title')}</span>
                </h4>
                <div className="bg-[#F9FAFB] p-3.5 rounded-xl border border-[#E5E7EB] border-l-4 border-l-[#F97316] text-[#334155] text-xs max-h-[220px] overflow-y-auto whitespace-pre-wrap leading-relaxed">
                  {complaint.translatedLetter}
                </div>
              </div>
            )}

            {/* Additional Citizen Follow-ups (if present) */}
            {complaint.additionalIssues && complaint.additionalIssues.length > 0 && (
              <div className="pt-2 border-t border-[#F3F4F6] space-y-2">
                <h4 className="text-xs font-bold text-[#0F172A] uppercase tracking-wider">
                  {t('details_citizen_updates')}
                </h4>
                <div className="space-y-2">
                  {complaint.additionalIssues.map((issue, idx) => (
                    <div key={idx} className="bg-[#F9FAFB] p-3 rounded-lg border border-[#E5E7EB] text-xs text-[#334155]">
                      <p className="text-[10px] text-[#6B7280] mb-1 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(issue.addedAt).toLocaleString()}
                      </p>
                      <p className="whitespace-pre-wrap">{issue.description}</p>
                      {issue.imageUrl && (
                        <img src={issue.imageUrl} alt="Update" className="mt-2 rounded-lg border border-[#E5E7EB] max-h-40 object-cover" />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

        </div>

      </div>

      {/* Citizen Resolution Modal */}
        <AnimatePresence>
          {showCitizenResolveModal && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            >
              <motion.div 
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              className="bg-white p-6 sm:p-8 rounded-2xl w-full max-w-md border border-[#E5E7EB] shadow-2xl relative max-h-[90vh] overflow-y-auto text-[#0F172A]"
            >
              <button 
                onClick={() => {
                  setShowCitizenResolveModal(false);
                  setCitizenResolveImage(null);
                  setCitizenResolveImagePreview(null);
                  setCitizenResolveRemarks('');
                }} 
                className="absolute top-5 right-5 text-[#6B7280] hover:text-[#0F172A] transition-colors"
              >
                <X className="w-5 h-5"/>
              </button>
              
              <h3 className="text-xl font-bold text-[#0F172A] mb-1 flex items-center gap-2">
                <Trophy className="w-5 h-5 text-[#D97706]" />
                Community Resolution
              </h3>
              <p className="text-xs text-[#6B7280] mb-5">
                Upload a photo proving this issue has been resolved.
              </p>

              <div className="space-y-4 mb-6">
                <div>
                  <label className="block text-xs font-semibold text-[#4B5563] mb-1.5 flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-[#0284C7]" />
                    Proof Photo (Required)
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleCitizenResolveFileChange(file);
                    }}
                    className="w-full text-xs text-[#6B7280] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#F0F9FF] file:text-[#0284C7] hover:file:bg-[#E0F2FE] transition-all cursor-pointer"
                  />
                  {citizenResolveImagePreview && (
                    <div className="mt-3 relative w-full h-36 rounded-xl overflow-hidden border border-[#E5E7EB]">
                      <img src={citizenResolveImagePreview} alt="Preview" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => {
                          setCitizenResolveImage(null);
                          setCitizenResolveImagePreview(null);
                          setCitizenVerifyResult(null);
                        }}
                        className="absolute top-2 right-2 bg-black/60 p-1.5 rounded-full text-white hover:bg-black/80 transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                  {(citizenVerifying || citizenVerifyResult) && (
                    <div className="mt-3">
                      <ResolutionVerificationBanner verifying={citizenVerifying} result={citizenVerifyResult} />
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4B5563] mb-1">Remarks</label>
                  <textarea 
                    value={citizenResolveRemarks} 
                    onChange={(e) => setCitizenResolveRemarks(e.target.value)} 
                    placeholder="How was it resolved?"
                    className="w-full bg-white border border-[#D1D5DB] rounded-xl px-3.5 py-2.5 text-xs text-[#0F172A] placeholder-[#9CA3AF] focus:outline-none focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7] resize-none h-20" 
                  />
                </div>
              </div>

              <div className="flex gap-3">
                <button 
                  onClick={() => {
                    setShowCitizenResolveModal(false);
                    setCitizenResolveImage(null);
                    setCitizenResolveImagePreview(null);
                    setCitizenVerifyResult(null);
                    setCitizenResolveRemarks('');
                  }} 
                  className="flex-1 py-2.5 px-4 rounded-xl font-semibold text-xs border border-[#D1D5DB] text-[#334155] hover:bg-[#F9FAFB] transition-colors"
                  disabled={isSubmittingResolve}
                >
                  Cancel
                </button>
                <button 
                  onClick={handleCitizenResolve} 
                  disabled={isSubmittingResolve || citizenVerifying || !citizenVerifyResult?.verified}
                  className="flex-1 py-2.5 px-4 bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-50 text-white font-semibold text-xs rounded-xl shadow-sm transition-colors flex items-center justify-center cursor-pointer"
                >
                  {isSubmittingResolve ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Claim Resolution'}
                </button>
              </div>
            </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Admin Multipurpose Action Modal (Resolve / Verification / Flag / Remark) */}
        <AnimatePresence>
          {isAdmin && adminModalOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 sm:p-6"
              onClick={() => setAdminModalOpen(false)}
            >
              <motion.div
                initial={{ scale: 0.95, opacity: 0, y: 10 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.95, opacity: 0, y: 10 }}
                onClick={(e) => e.stopPropagation()}
                className="bg-white p-6 sm:p-7 rounded-2xl w-full max-w-md space-y-5 border border-[#E2E8F0] shadow-xl"
              >
                <div className="flex items-center justify-between pb-3 border-b border-[#F1F5F9]">
                  <h3 className="text-lg font-bold text-[#0F172A] tracking-tight">
                    {adminModalType === 'resolve' && 'Mark Issue as Resolved'}
                    {adminModalType === 'verification' && 'Override Verification Status'}
                    {adminModalType === 'remark' && 'Add Timeline Remark'}
                    {adminModalType === 'flag' && (adminModalTarget?.alreadyFlagged ? 'Manage Flagged Complaint' : 'Flag Complaint to Queue')}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setAdminModalOpen(false)}
                    className="p-1 rounded-lg text-[#94A3B8] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {adminModalType === 'resolve' && (
                  <>
                    <p className="text-xs text-[#64748B]">Attach an optional photo showing the completed civic repair or resolution as proof.</p>
                    <input
                      ref={adminResolveInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleAdminResolveFileChange}
                      className="hidden"
                    />
                    <input
                      ref={adminResolveCameraRef}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handleAdminResolveFileChange}
                      className="hidden"
                    />

                    {adminResolvePreview ? (
                      <div className="space-y-3">
                        <div className="relative w-full rounded-xl overflow-hidden border border-[#E2E8F0] group shadow-xs">
                          <img src={adminResolvePreview} alt="Evidence" className="w-full h-48 object-cover" />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <button
                              type="button"
                              onClick={() => {
                                setAdminResolveFile(null);
                                setAdminResolvePreview(null);
                                setAdminVerifyResult(null);
                              }}
                              className="bg-red-600 text-white p-2.5 rounded-full hover:bg-red-700 transition shadow cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                          {adminVerifyResult?.verified && (
                            <div className="absolute bottom-2 left-2 px-2.5 py-1 bg-emerald-600/90 backdrop-blur text-[10px] font-bold rounded-full text-white flex items-center gap-1 shadow-xs">
                              <CheckCircle2 className="w-3 h-3" />
                              Verified Evidence
                            </div>
                          )}
                        </div>
                        <ResolutionVerificationBanner verifying={adminResolveUploading} result={adminVerifyResult} />
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-3">
                        <div
                          onClick={() => adminResolveInputRef.current?.click()}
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
                          onClick={() => adminResolveCameraRef.current?.click()}
                          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[#F0F9FF] text-[#0284C7] rounded-xl border border-[#BAE6FD] hover:bg-[#E0F2FE] transition-all font-semibold text-xs cursor-pointer shadow-2xs"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          <span>Snap Photo with Camera</span>
                        </button>
                      </div>
                    )}
                  </>
                )}

                {adminModalType === 'verification' && (
                  <>
                    <p className="text-xs text-[#64748B]">
                      Provide an optional administrative reason for setting verification status to <b>{adminModalTarget?.newVerification}</b>.
                    </p>
                    <textarea
                      value={adminModalInput}
                      onChange={(e) => setAdminModalInput(e.target.value)}
                      placeholder="Enter reason for verification override..."
                      className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl px-3.5 py-2.5 text-xs text-[#0F172A] focus:outline-none focus:bg-white focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20 resize-none h-24"
                    />
                  </>
                )}

                {adminModalType === 'remark' && (
                  <>
                    <p className="text-xs text-[#64748B]">This remark will appear in the complaint tracking timeline for citizens and officials.</p>
                    <textarea
                      value={adminModalInput}
                      onChange={(e) => setAdminModalInput(e.target.value)}
                      placeholder="Enter timeline update or remark..."
                      className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl px-3.5 py-2.5 text-xs text-[#0F172A] focus:outline-none focus:bg-white focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20 resize-none h-24"
                    />
                  </>
                )}

                {adminModalType === 'flag' && (
                  <>
                    <p className="text-xs text-[#64748B]">
                      Flagging <b>{complaint.problemType || 'this complaint'}</b> moves it to the <b>Flagged Queue</b> for moderation and anomaly review.
                    </p>
                    <textarea
                      value={adminModalInput}
                      onChange={(e) => setAdminModalInput(e.target.value)}
                      placeholder="Enter flag reason (optional, e.g., Suspected duplicate, unclear photo, wrong location)..."
                      className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl px-3.5 py-2.5 text-xs text-[#0F172A] focus:outline-none focus:bg-white focus:border-[#D97706] focus:ring-2 focus:ring-[#D97706]/20 resize-none h-24"
                    />
                  </>
                )}

                <div className="flex space-x-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setAdminModalOpen(false)}
                    className="flex-1 py-2.5 rounded-xl border border-[#CBD5E1] text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  {adminModalType === 'flag' && adminModalTarget?.alreadyFlagged && (
                    <button
                      type="button"
                      onClick={handleAdminUnflag}
                      className="flex-1 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Unflag
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={submitAdminModal}
                    disabled={
                      adminResolveUploading ||
                      (adminModalType === 'resolve' && Boolean(adminResolveFile) && !adminVerifyResult?.verified)
                    }
                    className={`flex-1 py-2.5 rounded-xl text-white font-semibold text-xs shadow-xs transition-colors cursor-pointer disabled:opacity-50 ${
                      adminModalType === 'flag'
                        ? 'bg-[#D97706] hover:bg-[#B45309]'
                        : 'bg-[#0284C7] hover:bg-[#0369A1]'
                    }`}
                  >
                    {adminResolveUploading
                      ? 'Verifying...'
                      : adminModalType === 'flag'
                        ? (adminModalTarget?.alreadyFlagged ? 'Update Flag' : 'Flag Complaint')
                        : 'Confirm'}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Admin Assign Worker & Dispatch Email Modal */}
        <AnimatePresence>
          {isAdmin && assignModalOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
              onClick={() => setAssignModalOpen(false)}
            >
              <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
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

                <div className="mb-4 p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs space-y-1.5">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-slate-800">
                      #{formatComplaintId(complaint)}: {complaint.problemType || 'Civic Issue'}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-800">
                      {complaint.department || getDepartment(complaint.problemType)}
                    </span>
                  </div>
                  <div className="text-slate-500 text-[11px] truncate">
                    📍 {complaint.location?.address || complaint.locationAddress || 'Location coordinates specified'}
                  </div>
                  <div className="flex items-center space-x-3 text-[11px] text-slate-500">
                    <span>Severity: <strong className="text-slate-700">{normalizeComplaintSeverity(complaint.severity)}</strong></span>
                    <span>Status: <strong className="text-slate-700">{normalizeComplaintStatus(complaint.status)}</strong></span>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Select Field Worker</label>
                    {workers.length === 0 ? (
                      <div className="p-3 bg-amber-50 text-amber-800 border border-amber-200 rounded-xl text-xs">
                        No workers found. Please add field workers first in Admin → Field Workers.
                      </div>
                    ) : (
                      <select
                        value={selectedWorkerId}
                        onChange={(e) => {
                          const wid = e.target.value;
                          setSelectedWorkerId(wid);
                          const w = workers.find((item) => (item._id || item.id) === wid);
                          setAssignWorkerEmail(w?.email || '');
                        }}
                        className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 bg-white"
                      >
                        <option value="">-- Choose Worker to Assign --</option>
                        {workers.map((w) => {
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

                  <div className="p-3 rounded-xl bg-blue-50/60 border border-blue-200/70 text-xs space-y-1">
                    <div className="flex items-center justify-between text-blue-900 font-bold text-[11px]">
                      <span className="flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-blue-600" />
                        Live Email Dispatch Preview
                      </span>
                      <span className="text-[10px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded font-mono">Nodemailer</span>
                    </div>
                    <div className="p-2.5 bg-white rounded-lg border border-blue-100 font-mono text-[11px] text-slate-700 leading-relaxed shadow-xs">
                      Subject: New Task Assigned (#{formatComplaintId(complaint)}): {complaint.problemType || 'Civic Issue'} [{normalizeComplaintSeverity(complaint.severity)}]<br />
                      Location: {(complaint.location?.address || complaint.locationAddress || 'Field Location').slice(0, 45)}<br />
                      Includes: Google Maps link + Evidence photo
                    </div>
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
                        if (!selectedWorkerId || !complaint) return;
                        const w = workers.find((item) => (item._id || item.id) === selectedWorkerId);
                        const cleanPhone = String(w?.phone || '').replace(/[^0-9]/g, '').slice(-10);
                        if (cleanPhone.length !== 10) {
                          toast.error('No phone number registered for this worker');
                          return;
                        }
                        const msg = `*CIVIC ALERT: New Task Assigned*\n\n` +
                          `👤 *Worker:* ${w?.name}\n` +
                          `⚠️ *Issue:* ${complaint.problemType || 'Civic Issue'} (${normalizeComplaintSeverity(complaint.severity)})\n` +
                          `📍 *Location:* ${complaint.location?.address || complaint.locationAddress || 'See Portal'}\n` +
                          `🆔 *Task ID:* #${formatComplaintId(complaint)}\n\n` +
                          `Please inspect and resolve urgently.`;
                        window.open(`https://wa.me/91${cleanPhone}?text=${encodeURIComponent(msg)}`, '_blank');
                      }}
                      disabled={!selectedWorkerId || !workers.find((item) => (item._id || item.id) === selectedWorkerId)?.phone}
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

export default Details;
