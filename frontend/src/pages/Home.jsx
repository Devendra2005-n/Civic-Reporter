import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { 
  ArrowRight, Map, FileText, Camera, Sparkles, Zap, Shield, Activity, 
  CheckCircle2, Clock, MapPin, Building2, Globe, ThumbsUp, AlertTriangle, 
  ChevronRight, Play, Pause, Volume2, VolumeX, Maximize2, Layers, Check, 
  Droplets, Lightbulb, Trash2, ShieldCheck, RefreshCw, Eye
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { getPublicStats, getComplaints } from '../services/api';

const classifyCategory = (problemType = '') => {
  const lower = String(problemType).toLowerCase();
  if (
    lower.includes('pothole') ||
    lower.includes('road') ||
    lower.includes('asphalt') ||
    lower.includes('manhole') ||
    lower.includes('pavement')
  ) {
    return 'potholes';
  }
  if (
    lower.includes('garbage') ||
    lower.includes('waste') ||
    lower.includes('trash') ||
    lower.includes('sanitation') ||
    lower.includes('litter') ||
    lower.includes('dump')
  ) {
    return 'garbage';
  }
  if (
    lower.includes('streetlight') ||
    lower.includes('light') ||
    lower.includes('lamp') ||
    lower.includes('pole') ||
    lower.includes('electric')
  ) {
    return 'streetlights';
  }
  if (
    lower.includes('water') ||
    lower.includes('pipe') ||
    lower.includes('leak') ||
    lower.includes('supply')
  ) {
    return 'water';
  }
  if (
    lower.includes('drain') ||
    lower.includes('sewer') ||
    lower.includes('gutter') ||
    lower.includes('flood') ||
    lower.includes('overflow')
  ) {
    return 'drainage';
  }
  return 'public';
};

const computeStatsFromComplaints = (complaints = []) => {
  const totalComplaints = complaints.length;
  let resolvedComplaints = 0;
  const areaSet = new Set();
  const reporterSet = new Set();
  const monthlyReporterSet = new Set();
  const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
  let responseHoursSum = 0;
  let respondedCount = 0;

  const categories = {
    potholes: { total: 0, resolved: 0 },
    garbage: { total: 0, resolved: 0 },
    streetlights: { total: 0, resolved: 0 },
    water: { total: 0, resolved: 0 },
    drainage: { total: 0, resolved: 0 },
    public: { total: 0, resolved: 0 },
  };

  for (const c of complaints) {
    const isResolved = c.status === 'Resolved';
    if (isResolved) resolvedComplaints += 1;

    const areaKey = (c.area || c.city || c.authorityBody || c.district || '')
      .trim()
      .toLowerCase();
    if (areaKey) areaSet.add(areaKey);

    const reporterKey = (c.userEmail || c.userId || '').trim().toLowerCase();
    if (reporterKey && reporterKey !== 'anonymous') {
      reporterSet.add(reporterKey);
      const createdMs = c.createdAt ? new Date(c.createdAt).getTime() : 0;
      if (createdMs >= thirtyDaysAgo) {
        monthlyReporterSet.add(reporterKey);
      }
    }

    const catKey = classifyCategory(c.problemType);
    categories[catKey].total += 1;
    if (isResolved) categories[catKey].resolved += 1;

    const createdMs = c.createdAt ? new Date(c.createdAt).getTime() : NaN;
    if (Number.isFinite(createdMs)) {
      let respMs = null;
      if (c.assignedAt) {
        const t = new Date(c.assignedAt).getTime();
        if (Number.isFinite(t) && t >= createdMs) respMs = t;
      } else if (Array.isArray(c.timeline) && c.timeline.length > 1) {
        const initStatus = c.timeline[0]?.status;
        const entry = c.timeline.slice(1).find(
          (e) => e?.timestamp && (e.updatedBy !== 'System' || e.status !== initStatus)
        );
        if (entry) {
          const t = new Date(entry.timestamp).getTime();
          if (Number.isFinite(t) && t >= createdMs) respMs = t;
        }
      } else if (isResolved && c.resolvedAt) {
        const t = new Date(c.resolvedAt).getTime();
        if (Number.isFinite(t) && t >= createdMs) respMs = t;
      }

      if (respMs !== null) {
        responseHoursSum += (respMs - createdMs) / 3600000;
        respondedCount += 1;
      }
    }
  }

  return {
    totalComplaints,
    resolvedComplaints,
    resolutionRate:
      totalComplaints > 0
        ? Number(((resolvedComplaints / totalComplaints) * 100).toFixed(1))
        : 0,
    areasCovered: areaSet.size,
    avgResponseHours:
      respondedCount > 0 ? Number((responseHoursSum / respondedCount).toFixed(1)) : null,
    respondedCount,
    languagesCount: 13,
    activeCitizens: reporterSet.size,
    monthlyCitizens: monthlyReporterSet.size,
    categories,
  };
};

const formatAvgResponse = (hours) => {
  if (hours === null || hours === undefined) return '—';
  if (hours < 1) return '< 1 hr';
  if (hours < 24) return `${hours < 10 ? hours.toFixed(1) : Math.round(hours)} hrs`;
  return `${(hours / 24).toFixed(1)} days`;
};

const formatCompactCount = (count) => {
  if (!count) return '0';
  if (count >= 1000) return `+${(count / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return String(count);
};

const Home = () => {
  const { isAdmin } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [liveStats, setLiveStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    const fetchLiveStats = async () => {
      try {
        try {
          const res = await getPublicStats();
          if (isMounted && res?.data && typeof res.data.totalComplaints === 'number') {
            setLiveStats(res.data);
            return;
          }
        } catch {
          // Fallback to /complaints if /complaints/stats is not available
        }

        const res = await getComplaints();
        if (isMounted && Array.isArray(res?.data)) {
          setLiveStats(computeStatsFromComplaints(res.data));
        }
      } catch (err) {
        console.error('Failed to fetch home statistics:', err);
      } finally {
        if (isMounted) setStatsLoading(false);
      }
    };

    fetchLiveStats();
    return () => {
      isMounted = false;
    };
  }, []);

  // Video streams configuration
  const videoClips = [
    {
      id: 'roads',
      title: 'Road Damage & Potholes',
      category: 'Pothole Detection',
      videoUrl: '/sc1.mp4',
      ward: 'Ward 14 · Station Road',
      status: 'In Progress',
      confidence: '98.4%',
      badgeColor: 'bg-[#FFFBEB] text-[#D97706] border-[#FDE68A]',
      accentColor: '#F97316'
    },
    {
      id: 'sanitation',
      title: 'Waste & Public Cleanliness',
      category: 'Sanitation Dispatch',
      videoUrl: '/sc2.mp4',
      ward: 'Ward 08 · Market Yard',
      status: 'Under Review',
      confidence: '96.2%',
      badgeColor: 'bg-[#F0FDF4] text-[#16A34A] border-[#BBF7D0]',
      accentColor: '#16A34A'
    },
    {
      id: 'streetlights',
      title: 'Streetlights & Electrical',
      category: 'Public Safety',
      videoUrl: '/sc3.mp4',
      ward: 'Ward 22 · Shivaji Chowk',
      status: 'Resolved',
      confidence: '99.1%',
      badgeColor: 'bg-[#F0FDF4] text-[#16A34A] border-[#BBF7D0]',
      accentColor: '#D97706'
    },
    {
      id: 'drainage',
      title: 'Drainage & Water Overflow',
      category: 'Flood Prevention',
      videoUrl: '/sc4.mp4',
      ward: 'Ward 05 · Riverfront Bridge',
      status: 'Authority Alerted',
      confidence: '97.5%',
      badgeColor: 'bg-[#EFF6FF] text-[#0284C7] border-[#BAE6FD]',
      accentColor: '#7C3AED'
    }
  ];

  const [activeClipIndex, setActiveClipIndex] = useState(0);
  const activeClip = videoClips[activeClipIndex];
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const videoRef = useRef(null);

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      videoRef.current.play();
      setIsPlaying(true);
    }
  };

  const toggleMute = () => {
    if (!videoRef.current) return;
    videoRef.current.muted = !isMuted;
    setIsMuted(!isMuted);
  };

  const totalCount = liveStats?.totalComplaints ?? 0;
  const resolvedCount = liveStats?.resolvedComplaints ?? 0;
  const rateVal = liveStats?.resolutionRate ?? 0;
  const rateFormatted = rateVal % 1 === 0 ? `${rateVal}%` : `${rateVal.toFixed(1)}%`;
  const areasCount = liveStats?.areasCovered ?? 0;
  const activeCitizensCount = liveStats?.activeCitizens ?? 0;
  const monthlyCitizensCount = liveStats?.monthlyCitizens ?? 0;

  const formatCategoryBadge = (catId) => {
    if (statsLoading) return '...';
    const cat = liveStats?.categories?.[catId];
    if (!cat) return '0 reported';
    if (cat.resolved > 0) return `${cat.resolved.toLocaleString()} resolved`;
    return `${cat.total.toLocaleString()} reported`;
  };

  const stats = [
    {
      value: statsLoading ? '...' : resolvedCount.toLocaleString(),
      label: t('home_stat_resolved', 'Issues Resolved'),
      sub: statsLoading
        ? 'Loading live data...'
        : areasCount > 0
          ? t('home_stat_resolved_sub', 'Across {count} areas & wards').replace('{count}', areasCount.toLocaleString())
          : t('home_stat_resolved_sub_total', 'Out of {count} total reports').replace('{count}', totalCount.toLocaleString()),
      icon: CheckCircle2,
      color: 'text-[#16A34A]'
    },
    {
      value: statsLoading ? '...' : rateFormatted,
      label: t('home_stat_rate', 'Resolution Rate'),
      sub: statsLoading
        ? 'Loading live data...'
        : t('home_stat_rate_sub', '{resolved} of {total} resolved')
            .replace('{resolved}', resolvedCount.toLocaleString())
            .replace('{total}', totalCount.toLocaleString()),
      icon: Activity,
      color: 'text-[#0284C7]'
    },
    {
      value: statsLoading ? '...' : formatAvgResponse(liveStats?.avgResponseHours),
      label: t('home_stat_resp', 'Avg. First Response'),
      sub: statsLoading
        ? 'Loading live data...'
        : liveStats?.respondedCount > 0
          ? t('home_stat_resp_sub_tracked', 'Based on {count} tracked reports').replace('{count}', liveStats.respondedCount.toLocaleString())
          : t('home_stat_resp_sub', 'Direct municipal intake'),
      icon: Clock,
      color: 'text-[#D97706]'
    },
    {
      value: `${liveStats?.languagesCount ?? 13} Languages`,
      label: t('home_stat_pet', 'Automated Petitions'),
      sub: t('home_stat_pet_sub', 'Formal local language letters'),
      icon: Globe,
      color: 'text-[#7C3AED]'
    },
  ];

  const categories = [
    { id: 'potholes', name: t('cat_roads_potholes', 'Roads & Potholes'), icon: AlertTriangle, color: '#F97316', bg: '#FFF7ED', border: '#FED7AA', count: formatCategoryBadge('potholes'), desc: t('cat_roads_desc', 'Potholes, broken asphalt, uneven road surfaces, missing manhole covers.') },
    { id: 'garbage', name: t('cat_waste_sanitation', 'Waste & Sanitation'), icon: Trash2, color: '#16A34A', bg: '#F0FDF4', border: '#BBF7D0', count: formatCategoryBadge('garbage'), desc: t('cat_waste_desc', 'Overflowing dumpsters, public littering, uncollected residential waste.') },
    { id: 'streetlights', name: t('cat_streetlights_poles', 'Streetlights & Poles'), icon: Lightbulb, color: '#D97706', bg: '#FFFBEB', border: '#FDE68A', count: formatCategoryBadge('streetlights'), desc: t('cat_streetlights_desc', 'Dark road stretches, blinking lamps, hazardous exposed electrical cables.') },
    { id: 'water', name: t('cat_water_pipelines', 'Water & Pipelines'), icon: Droplets, color: '#0284C7', bg: '#F0F9FF', border: '#BAE6FD', count: formatCategoryBadge('water'), desc: t('cat_water_desc', 'Burst supply mains, low pressure, contaminated municipal drinking water.') },
    { id: 'drainage', name: t('cat_drainage_sewage', 'Drainage & Sewage'), icon: Layers, color: '#7C3AED', bg: '#F5F3FF', border: '#DDD6FE', count: formatCategoryBadge('drainage'), desc: t('cat_drainage_desc', 'Blocked storm gutters, stagnant rainwater, overflowing sewer lines.') },
    { id: 'public', name: t('cat_public_hazards', 'Public Hazards'), icon: Shield, color: '#4B5563', bg: '#F3F4F6', border: '#E5E7EB', count: formatCategoryBadge('public'), desc: t('cat_public_desc', 'Illegal encroachments, damaged footpaths, fallen branches, safety hazards.') }
  ];

  const workflowSteps = [
    {
      step: '01',
      title: t('wf_step1_title', 'Snap & Instant Detection'),
      desc: t('wf_step1_desc', 'Take a quick photo of the issue. Our integrated vision model instantly classifies the defect category, extracts verified GPS coordinates, and assigns severity.'),
      badge: t('wf_step1_badge', 'Vision AI & EXIF Verification'),
      icon: Camera
    },
    {
      step: '02',
      title: t('wf_step2_title', 'Automated Authority Routing'),
      desc: t('wf_step2_desc', 'Our engine identifies the jurisdictional body—Gram Panchayat, Municipal Council, or Corporation—and auto-generates a standardized formal petition in 13 languages.'),
      badge: t('wf_step2_badge', 'Auto Legal Letter Generator'),
      icon: Building2
    },
    {
      step: '03',
      title: t('wf_step3_title', 'Transparent Public Tracking'),
      desc: t('wf_step3_desc', 'Follow the progress in real time with an open audit timeline. Fellow citizens can upvote urgent reports, and authorities submit before/after photographic proof of resolution.'),
      badge: t('wf_step3_badge', 'Verified Before & After Closure'),
      icon: ShieldCheck
    }
  ];

  return (
    <div className="min-h-screen bg-[#F9FAFB] text-[#334155] font-sans antialiased overflow-x-hidden selection:bg-[#E0F2FE] selection:text-[#0369A1]">
      
      {/* =========================================================================
          HERO SECTION: 2-COLUMN MODERN SAAS WITH MULTI-SHAPE VIDEO SHOWCASE
         ========================================================================= */}
      <section className="relative pt-20 sm:pt-26 pb-16 sm:pb-20 overflow-hidden bg-white border-b border-[#E5E7EB]">
        
        {/* Subtle architectural dot grid background */}
        <div 
          className="absolute inset-0 pointer-events-none opacity-[0.35]" 
          style={{
            backgroundImage: `radial-gradient(#CBD5E1 1px, transparent 1px)`,
            backgroundSize: '24px 24px'
          }}
        />

        {/* Ambient Top Glow */}
        <div className="absolute top-0 right-1/4 w-[600px] h-[350px] bg-gradient-to-b from-[#F0F9FF] to-transparent rounded-full blur-3xl pointer-events-none -z-0" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
            
            {/* ================= LEFT COLUMN: ENGAGING CONTENT & CALL TO ACTION ================= */}
            <div className="lg:col-span-6 flex flex-col justify-center text-left">
              
              {/* Live Status Badge */}
              <motion.div 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F0F9FF] border border-[#BAE6FD] text-[#0284C7] text-xs font-semibold shadow-xs mb-6 w-fit"
              >
                <span className="w-2 h-2 rounded-full bg-[#16A34A] animate-ping" />
                <span>{t('hero_badge_intake')}</span>
                <span className="text-[#9CA3AF]">•</span>
                <span className="text-[#0369A1] hidden sm:inline">{t('hero_badge_dispatch')}</span>
                <ChevronRight className="w-3.5 h-3.5 text-[#0284C7]" />
              </motion.div>

              {/* Main Headline */}
              <motion.h1 
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.1 }}
                className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-[#0F172A] tracking-tight leading-[1.12] mb-5"
              >
                {t('hero_title_1')}{' '}
                <span className="text-[#0284C7] block sm:inline">
                  {t('hero_title_2')}
                </span>
              </motion.h1>

              {/* Subtitle */}
              <motion.p 
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.2 }}
                className="text-base sm:text-lg text-[#4B5563] leading-relaxed mb-8 max-w-xl font-normal"
              >
                {t('hero_subtitle')}
              </motion.p>

              {/* Action Buttons */}
              <motion.div 
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.3 }}
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-4 mb-8"
              >
                {!isAdmin && (
                  <button
                    onClick={() => navigate('/submit')}
                    className="px-7 py-3.5 bg-[#0284C7] hover:bg-[#0369A1] text-white font-semibold rounded-xl shadow-sm hover:shadow-md transition-all flex items-center justify-center gap-2.5 text-sm sm:text-base group"
                  >
                    <Camera className="w-4 h-4 text-white group-hover:scale-110 transition-transform" />
                    <span>{t('hero_cta_report')}</span>
                    <ArrowRight className="w-4 h-4 text-white group-hover:translate-x-1 transition-transform" />
                  </button>
                )}

                <button
                  onClick={() => navigate('/dashboard')}
                  className="px-7 py-3.5 bg-white hover:bg-[#F3F4F6] text-[#0F172A] font-semibold rounded-xl border border-[#D1D5DB] hover:border-[#9CA3AF] shadow-xs transition-all flex items-center justify-center gap-2.5 text-sm sm:text-base"
                >
                  <Map className="w-4 h-4 text-[#0284C7]" />
                  <span>{t('hero_cta_dashboard')}</span>
                </button>
              </motion.div>

              {/* Citizen Social Proof Stack */}
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.5, delay: 0.4 }}
                className="flex items-center gap-4 pt-4 border-t border-[#E5E7EB]"
              >
                <div className="flex -space-x-2">
                  <div className="w-8 h-8 rounded-full bg-[#0284C7] text-white flex items-center justify-center text-xs font-bold border-2 border-white shadow-xs">
                    DP
                  </div>
                  <div className="w-8 h-8 rounded-full bg-[#16A34A] text-white flex items-center justify-center text-xs font-bold border-2 border-white shadow-xs">
                    AK
                  </div>
                  <div className="w-8 h-8 rounded-full bg-[#F59E0B] text-white flex items-center justify-center text-xs font-bold border-2 border-white shadow-xs">
                    RS
                  </div>
                  <div className="w-8 h-8 rounded-full bg-[#475569] text-white flex items-center justify-center text-xs font-bold border-2 border-white shadow-xs">
                    {statsLoading ? '...' : formatCompactCount(activeCitizensCount)}
                  </div>
                </div>

                <div className="text-xs">
                  <p className="font-bold text-[#0F172A]">
                    {statsLoading
                      ? 'Loading citizen stats...'
                      : t('hero_citizens_count', 'Joined by {count} Active Citizens').replace('{count}', activeCitizensCount.toLocaleString())}
                  </p>
                  <p className="text-[#6B7280]">{t('hero_free_text')}</p>
                </div>
              </motion.div>

            </div>

            {/* ================= RIGHT COLUMN: INTERACTIVE MULTI-SHAPE VIDEO HERO ================= */}
            <div className="lg:col-span-6 relative flex flex-col items-center -mt-4 sm:-mt-8 lg:-mt-12 top-[5px]">
              
              {/* Outer decorative ambient backlight */}
              <div className="absolute -inset-2 bg-gradient-to-tr from-[#BAE6FD]/40 to-[#E0F2FE]/20 rounded-3xl blur-2xl -z-10 pointer-events-none" />

              {/* Main Interactive Video Card Container (Square with rounded-3xl) */}
              <motion.div 
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.2 }}
                className="w-full max-w-lg bg-white rounded-3xl p-3 sm:p-4 border border-[#E5E7EB] shadow-2xl relative"
              >
                
                {/* Header HUD Bar */}
                <div className="flex items-center justify-between px-2 pb-2.5 border-b border-[#E5E7EB] mb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626] animate-pulse" />
                    <span className="text-xs font-bold text-[#0F172A] tracking-tight uppercase">
                      {t('live_feed')}
                    </span>
                    <span className="text-[11px] font-mono text-[#6B7280]">
                      ({activeClip.ward})
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button 
                      onClick={toggleMute}
                      className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#0F172A] hover:bg-[#F3F4F6] transition-colors"
                      title={isMuted ? "Unmute video" : "Mute video"}
                    >
                      {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    </button>
                    <button 
                      onClick={togglePlay}
                      className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#0F172A] hover:bg-[#F3F4F6] transition-colors"
                      title={isPlaying ? "Pause video" : "Play video"}
                    >
                      {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Video Frame (Square with rounded-2xl, AI Laser Scanner effect) */}
                <div className="relative aspect-square w-full rounded-2xl overflow-hidden bg-black border border-[#E5E7EB] shadow-inner group">
                  
                  {/* The active looping video */}
                  <video
                    key={activeClip.videoUrl}
                    ref={videoRef}
                    src={activeClip.videoUrl}
                    autoPlay
                    loop
                    muted={isMuted}
                    playsInline
                    className="w-full h-full object-cover"
                  />

                  {/* Gentle gradient overlay for contrast */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-black/30 pointer-events-none" />

                  {/* AI Vision Laser Scanning Animation Line */}
                  <motion.div
                    className="absolute left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-[#38BDF8] to-transparent shadow-[0_0_12px_#38BDF8] pointer-events-none z-10"
                    animate={{
                      top: ['5%', '92%', '5%'],
                      opacity: [0.3, 0.9, 0.3]
                    }}
                    transition={{
                      duration: 3.5,
                      repeat: Infinity,
                      ease: 'easeInOut'
                    }}
                  />

                  {/* Floating AI Detection Box Overlay */}
                  <div className="absolute top-4 left-4 z-20 flex items-center gap-2">
                    <div className="px-2.5 py-1 rounded-lg bg-black/60 backdrop-blur-md border border-white/20 text-white text-[11px] font-semibold flex items-center gap-1.5 shadow-lg">
                      <Sparkles className="w-3.5 h-3.5 text-[#38BDF8]" />
                      <span>{activeClip.category}</span>
                      <span className="text-[#38BDF8] font-bold">({activeClip.confidence})</span>
                    </div>
                  </div>

                  {/* Bottom Video HUD Overlay */}
                  <div className="absolute bottom-4 left-4 right-4 z-20 flex items-end justify-between gap-3 text-white">
                    <div>
                      <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold border mb-1.5 ${activeClip.badgeColor}`}>
                        {activeClip.status}
                      </span>
                      <h4 className="text-sm sm:text-base font-bold text-white drop-shadow-sm leading-tight">
                        {activeClip.title}
                      </h4>
                      <p className="text-[11px] text-white/80 flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3 h-3 text-[#38BDF8]" />
                        {activeClip.ward}
                      </p>
                    </div>

                    <button 
                      onClick={() => navigate('/dashboard')}
                      className="px-2.5 py-1.5 rounded-lg bg-white/20 hover:bg-white/30 backdrop-blur-md text-white text-xs font-semibold flex items-center gap-1 transition-all border border-white/20 shrink-0"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Track</span>
                    </button>
                  </div>

                </div>

                {/* ================= SECONDARY SHAPE 1: FLOATING CAPSULE VIDEO (Top-Right) ================= */}
                <motion.div
                  animate={{ y: [0, -8, 0] }}
                  transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                  className="hidden sm:flex absolute -top-6 -right-6 z-30 bg-white p-2 rounded-2xl border border-[#BAE6FD] shadow-xl items-center gap-2.5 max-w-[210px]"
                >
                  {/* Mini Pill Shaped Secondary Video Preview */}
                  <div className="w-12 h-12 rounded-xl overflow-hidden shrink-0 border border-[#E5E7EB] bg-black">
                    <video
                      src="/sc2.mp4"
                      autoPlay
                      loop
                      muted
                      playsInline
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="text-left pr-1">
                    <span className="text-[10px] font-bold uppercase text-[#16A34A] block">
                      ✓ {t('status_road_paved')}
                    </span>
                    <p className="text-[11px] font-bold text-[#0F172A] leading-tight">
                      {t('status_ward_cleaned')}
                    </p>
                    <p className="text-[10px] text-[#6B7280]">{t('status_resolved_24h')}</p>
                  </div>
                </motion.div>

                {/* ================= SECONDARY SHAPE 2: FLOATING BADGE (Bottom-Left) ================= */}
                <motion.div
                  animate={{ y: [0, 8, 0] }}
                  transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut', delay: 0.5 }}
                  className="hidden sm:flex absolute -bottom-6 -left-6 z-30 bg-white p-2.5 rounded-2xl border border-[#E5E7EB] shadow-xl items-center gap-3"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] flex items-center justify-center text-[#16A34A]">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div className="text-left">
                    <p className="text-xs font-bold text-[#0F172A]">{t('legal_route')}</p>
                    <p className="text-[11px] text-[#6B7280]">{t('legal_route_sub')}</p>
                  </div>
                </motion.div>

                {/* Video Switcher Tabs (Click to swap the main square video) */}
                <div className="mt-3 pt-3 border-t border-[#E5E7EB]">
                  <p className="text-[11px] font-semibold text-[#6B7280] uppercase tracking-wider mb-2 text-left px-1">
                    {t('select_incident')}
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {videoClips.map((clip, index) => {
                      const categoryNameMap = {
                        roads: t('cat_roads'),
                        sanitation: t('cat_sanitation'),
                        streetlights: t('cat_streetlights'),
                        drainage: t('cat_drainage'),
                      };
                      const localizedCategoryName = categoryNameMap[clip.id] || (clip.id.charAt(0).toUpperCase() + clip.id.slice(1));
                      return (
                        <button
                          key={clip.id}
                          onClick={() => setActiveClipIndex(index)}
                          className={`px-2 py-1.5 rounded-xl text-xs font-semibold transition-all text-left flex items-center gap-1.5 ${
                            activeClipIndex === index
                              ? 'bg-[#F0F9FF] text-[#0284C7] border border-[#BAE6FD] shadow-xs'
                              : 'bg-[#F9FAFB] text-[#4B5563] border border-[#E5E7EB] hover:bg-[#F3F4F6]'
                          }`}
                        >
                          <span 
                            className="w-2 h-2 rounded-full shrink-0" 
                            style={{ backgroundColor: clip.accentColor }} 
                          />
                          <span className="truncate">{localizedCategoryName}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

              </motion.div>

            </div>

          </div>

          {/* =========================================================================
              HERO PRODUCT SHOWCASE: MACOS WINDOW / LIVE INTAKE CONSOLE MOCKUP
             ========================================================================= */}
          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.05 }}
            transition={{ duration: 0.6 }}
            className="mt-20 sm:mt-24 max-w-5xl mx-auto pt-10 border-t border-[#E5E7EB]/80"
          >
            {/* Showcase Section Heading */}
            <div className="text-center mb-8">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F0F9FF] border border-[#BAE6FD] text-[#0284C7] text-xs font-semibold mb-2 shadow-xs">
                <Sparkles className="w-3.5 h-3.5 text-[#0284C7]" />
                <span>Live Municipal Console Preview</span>
              </span>
              <h3 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
                Civic Incident Processing in Action
              </h3>
              <p className="text-xs sm:text-sm text-[#6B7280] max-w-xl mx-auto mt-1">
                See how a citizen's submitted complaint is instantly classified, packaged into a legal petition, and routed to the ward engineer.
              </p>
            </div>

            {/* macOS Window Card */}
            <div className="relative rounded-2xl bg-white border border-[#E5E7EB] shadow-xl p-2 sm:p-4">
              
              {/* macOS Chrome / Window Titlebar */}
              <div className="flex items-center justify-between pb-3 px-2 border-b border-[#E5E7EB]">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-[#EF4444]" />
                  <div className="w-3 h-3 rounded-full bg-[#F59E0B]" />
                  <div className="w-3 h-3 rounded-full bg-[#10B981]" />
                  <span className="ml-2 text-xs font-mono font-medium text-[#6B7280] hidden sm:inline">
                    civic-reporter.gov / live-intake-console
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#F0FDF4] text-[#16A34A] border border-[#BBF7D0]">
                    System Live • All Wards Active
                  </span>
                </div>
              </div>

              {/* Showcase Inner Card Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 p-3 sm:p-5 bg-[#F9FAFB] rounded-xl mt-3">
                
                {/* Left: Incident Preview */}
                <div className="lg:col-span-7 bg-white p-4 sm:p-5 rounded-xl border border-[#E5E7EB] shadow-xs flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div>
                        <div className="flex items-center gap-2 mb-1.5">
                          <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-[#EFF6FF] text-[#0284C7] border border-[#BAE6FD]">
                            REPORT #CR-1024
                          </span>
                          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-[#FFFBEB] text-[#D97706] border border-[#FDE68A]">
                            In Progress
                          </span>
                        </div>
                        <h3 className="text-base sm:text-lg font-bold text-[#0F172A] leading-snug">
                          Deep Road Pothole & Damaged Surface
                        </h3>
                        <p className="text-xs text-[#6B7280] flex items-center gap-1 mt-1">
                          <MapPin className="w-3.5 h-3.5 text-[#0284C7]" />
                          Station Road, Ward 14 • Near Central Market
                        </p>
                      </div>

                      <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA] shrink-0">
                        High Priority
                      </span>
                    </div>

                    <p className="text-xs text-[#4B5563] leading-relaxed mb-4">
                      Dangerous asphalt cavity causing severe vehicular disruption. Auto-verified via geolocation coordinates (16.7050° N, 74.2433° E).
                    </p>

                    {/* AI Confidence Meter */}
                    <div className="bg-[#F0F9FF] border border-[#BAE6FD] p-3 rounded-lg mb-4 flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <Sparkles className="w-4 h-4 text-[#0284C7]" />
                        <div>
                          <p className="text-xs font-bold text-[#0F172A]">Vision Model Confidence</p>
                          <p className="text-[11px] text-[#0369A1]">Pothole & Surface Erosion (98.4% match)</p>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-[#0284C7] bg-white px-2 py-1 rounded border border-[#BAE6FD]">
                        Auto-Classified
                      </span>
                    </div>
                  </div>

                  {/* Status Track */}
                  <div className="pt-3 border-t border-[#E5E7EB]">
                    <div className="flex items-center justify-between text-[11px] font-medium text-[#6B7280] mb-2">
                      <span className="text-[#0284C7] font-semibold">1. Reported</span>
                      <span className="text-[#0284C7] font-semibold">2. Under Review</span>
                      <span className="text-[#D97706] font-bold">3. In Progress</span>
                      <span>4. Resolved</span>
                    </div>
                    <div className="w-full h-2 bg-[#E5E7EB] rounded-full overflow-hidden flex">
                      <div className="w-3/4 bg-[#0284C7] h-full rounded-full" />
                    </div>
                  </div>
                </div>

                {/* Right: Authority & Resolution Preview */}
                <div className="lg:col-span-5 flex flex-col gap-4">
                  
                  {/* Routed Authority Card */}
                  <div className="bg-white p-4 rounded-xl border border-[#E5E7EB] shadow-xs">
                    <div className="flex items-center gap-3 mb-2">
                      <div className="w-9 h-9 rounded-lg bg-[#F0F9FF] border border-[#BAE6FD] flex items-center justify-center text-[#0284C7] shrink-0">
                        <Building2 className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold text-[#6B7280] uppercase tracking-wider">Assigned Authority</p>
                        <h4 className="text-sm font-bold text-[#0F172A]">Municipal Corporation · Roads Dept</h4>
                      </div>
                    </div>
                    <p className="text-xs text-[#4B5563]">
                      Automated petition sent with location boundaries, RTI tracking ID, and official gazetted template.
                    </p>
                  </div>

                  {/* Community Upvotes & Engagement */}
                  <div className="bg-white p-4 rounded-xl border border-[#E5E7EB] shadow-xs flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-semibold text-[#4B5563]">Community Validation</span>
                        <span className="text-xs font-bold text-[#0284C7] flex items-center gap-1">
                          <ThumbsUp className="w-3.5 h-3.5" /> 84 Citizens Endorsed
                        </span>
                      </div>
                      <p className="text-xs text-[#6B7280]">
                        Local neighborhood upvotes elevate this complaint on the Municipal Ward dashboard.
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-[#E5E7EB] flex items-center justify-between text-xs">
                      <span className="text-[#6B7280]">Est. Completion:</span>
                      <span className="font-bold text-[#16A34A]">Within 24 Hours</span>
                    </div>
                  </div>

                </div>

              </div>
            </div>
          </motion.div>

        </div>
      </section>

      {/* =========================================================================
          KEY STATS / MUNICIPAL IMPACT TICKER
         ========================================================================= */}
      <section className="py-12 bg-[#F9FAFB] border-b border-[#E5E7EB]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {stats.map((s, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 15 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.05 }}
                transition={{ duration: 0.4, delay: idx * 0.1 }}
                className="bg-white p-5 sm:p-6 rounded-2xl border border-[#E5E7EB] shadow-xs hover:border-[#BAE6FD] hover:shadow-sm transition-all"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">{s.value}</span>
                  <div className={`p-2 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] ${s.color}`}>
                    <s.icon className="w-5 h-5" />
                  </div>
                </div>
                <h4 className="text-sm font-bold text-[#0F172A] mb-0.5">{s.label}</h4>
                <p className="text-xs text-[#6B7280]">{s.sub}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* =========================================================================
          THE 3-STEP CIVIC ENGINE (HOW IT WORKS)
         ========================================================================= */}
      <section className="py-20 sm:py-28 bg-white border-b border-[#E5E7EB]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="text-center max-w-3xl mx-auto mb-16">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#0284C7] bg-[#F0F9FF] border border-[#BAE6FD] px-3.5 py-1 rounded-full">
              Seamless Workflow
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#0F172A] tracking-tight mt-4 mb-3">
              How Civic Reporter Resolves Grievances
            </h2>
            <p className="text-sm sm:text-base text-[#4B5563]">
              A modernized pipeline built to remove paperwork delays, bridge citizen reports directly to ward engineers, and maintain transparent public oversight.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
            {workflowSteps.map((step, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.05 }}
                transition={{ duration: 0.5, delay: idx * 0.15 }}
                className="bg-white rounded-2xl border border-[#E5E7EB] p-7 sm:p-8 flex flex-col justify-between hover:border-[#BAE6FD] hover:shadow-md transition-all group relative overflow-hidden"
              >
                {/* Top Accent Hover Line */}
                <div className="absolute top-0 left-0 w-full h-1 bg-[#0284C7] scale-x-0 group-hover:scale-x-100 transition-transform duration-300 origin-left" />

                <div>
                  <div className="flex items-center justify-between mb-6">
                    <div className="w-12 h-12 rounded-xl bg-[#F0F9FF] border border-[#BAE6FD] text-[#0284C7] flex items-center justify-center font-bold">
                      <step.icon className="w-6 h-6" />
                    </div>
                    <span className="text-3xl font-black text-[#E5E7EB] group-hover:text-[#BAE6FD] transition-colors select-none">
                      {step.step}
                    </span>
                  </div>

                  <span className="inline-block text-[11px] font-semibold text-[#0284C7] uppercase tracking-wider mb-2">
                    {step.badge}
                  </span>

                  <h3 className="text-xl font-bold text-[#0F172A] mb-3 group-hover:text-[#0284C7] transition-colors">
                    {step.title}
                  </h3>

                  <p className="text-sm text-[#4B5563] leading-relaxed">
                    {step.desc}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-[#F3F4F6] flex items-center text-xs font-semibold text-[#0284C7] group-hover:text-[#0369A1]">
                  <span>Learn more about Step {step.step}</span>
                  <ChevronRight className="w-4 h-4 ml-1 group-hover:translate-x-1 transition-transform" />
                </div>
              </motion.div>
            ))}
          </div>

        </div>
      </section>

      {/* =========================================================================
          ISSUE CATEGORIES OVERVIEW
         ========================================================================= */}
      <section className="py-20 sm:py-24 bg-[#F9FAFB] border-b border-[#E5E7EB]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-12">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#0284C7] bg-[#F0F9FF] border border-[#BAE6FD] px-3.5 py-1 rounded-full">
                Supported Problem Types
              </span>
              <h2 className="text-3xl font-extrabold text-[#0F172A] tracking-tight mt-3">
                What Can You Report?
              </h2>
              <p className="text-sm text-[#4B5563] mt-1">
                Our vision engine is trained on thousands of municipal defect types.
              </p>
            </div>

            <div className="mt-4 md:mt-0">
              <button
                onClick={() => navigate('/submit')}
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#0284C7] hover:text-[#0369A1] transition-colors"
              >
                <span>Report an unlisted issue</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {categories.map((c) => (
              <motion.div
                key={c.id}
                whileHover={{ y: -3 }}
                className="bg-white rounded-2xl border border-[#E5E7EB] p-5 sm:p-6 shadow-xs hover:border-[#BAE6FD] hover:shadow-sm transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div 
                      className="w-10 h-10 rounded-xl flex items-center justify-center border"
                      style={{ backgroundColor: c.bg, borderColor: c.border, color: c.color }}
                    >
                      <c.icon className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#F3F4F6] text-[#4B5563]">
                      {c.count}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-[#0F172A] mb-1.5">{c.name}</h3>
                  <p className="text-xs text-[#4B5563] leading-relaxed">{c.desc}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-[#F3F4F6] flex items-center justify-between">
                  <span className="text-[11px] text-[#6B7280]">AI Vision Model Supported</span>
                  <span className="w-2 h-2 rounded-full bg-[#16A34A]" />
                </div>
              </motion.div>
            ))}
          </div>

        </div>
      </section>

      {/* =========================================================================
          ENTERPRISE BENTO GRID (TECHNOLOGY & TRUST)
         ========================================================================= */}
      <section className="py-20 sm:py-28 bg-white border-b border-[#E5E7EB]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="text-center max-w-3xl mx-auto mb-16">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#0284C7] bg-[#F0F9FF] border border-[#BAE6FD] px-3.5 py-1 rounded-full">
              Engineered For Accuracy
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#0F172A] tracking-tight mt-4 mb-3">
              Built on Modern Civic Technology
            </h2>
            <p className="text-sm sm:text-base text-[#4B5563]">
              Combining state-of-the-art computer vision, GIS boundary algorithms, and multilingual generative models for frictionless civic management.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            {/* Bento Card 1: Vision Model */}
            <div className="md:col-span-2 bg-[#F9FAFB] rounded-2xl border border-[#E5E7EB] p-7 sm:p-9 flex flex-col justify-between">
              <div>
                <div className="w-11 h-11 rounded-xl bg-[#F0F9FF] border border-[#BAE6FD] text-[#0284C7] flex items-center justify-center mb-5">
                  <Sparkles className="w-5 h-5" />
                </div>
                <span className="text-xs font-semibold text-[#0284C7] uppercase tracking-wider">Automated Defect Recognition</span>
                <h3 className="text-2xl font-bold text-[#0F172A] mt-1 mb-3">
                  Computer Vision & Anti-Spam Classification
                </h3>
                <p className="text-sm text-[#4B5563] leading-relaxed max-w-xl">
                  Trained deep-learning models scan uploaded images in seconds to identify defects, reject invalid inputs (e.g., screenshots, indoor photos, selfies), and calculate severity levels to prioritize emergency road repairs.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3 mt-8 pt-6 border-t border-[#E5E7EB] text-center">
                <div className="bg-white p-3 rounded-xl border border-[#E5E7EB]">
                  <p className="text-lg font-bold text-[#0F172A]">98.2%</p>
                  <p className="text-[11px] text-[#6B7280]">Detection Accuracy</p>
                </div>
                <div className="bg-white p-3 rounded-xl border border-[#E5E7EB]">
                  <p className="text-lg font-bold text-[#0F172A]">&lt; 1.2s</p>
                  <p className="text-[11px] text-[#6B7280]">Inference Time</p>
                </div>
                <div className="bg-white p-3 rounded-xl border border-[#E5E7EB]">
                  <p className="text-lg font-bold text-[#16A34A]">Auto</p>
                  <p className="text-[11px] text-[#6B7280]">Spam Rejection</p>
                </div>
              </div>
            </div>

            {/* Bento Card 2: Geo-boundary */}
            <div className="bg-[#F9FAFB] rounded-2xl border border-[#E5E7EB] p-7 sm:p-9 flex flex-col justify-between">
              <div>
                <div className="w-11 h-11 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] text-[#16A34A] flex items-center justify-center mb-5">
                  <MapPin className="w-5 h-5" />
                </div>
                <span className="text-xs font-semibold text-[#16A34A] uppercase tracking-wider">Geospatial Intelligence</span>
                <h3 className="text-xl font-bold text-[#0F172A] mt-1 mb-3">
                  Precise GPS & Ward Mapping
                </h3>
                <p className="text-xs sm:text-sm text-[#4B5563] leading-relaxed">
                  Extracts EXIF metadata directly from camera captures, prevents duplicate issue submissions within proximity radius, and maps to the exact municipal ward.
                </p>
              </div>

              <div className="mt-6 p-3.5 bg-white rounded-xl border border-[#E5E7EB] flex items-center gap-3">
                <ShieldCheck className="w-5 h-5 text-[#16A34A] shrink-0" />
                <span className="text-xs font-medium text-[#334155]">Duplicate clustering prevents redundant work orders.</span>
              </div>
            </div>

            {/* Bento Card 3: Multilingual Drafting */}
            <div className="bg-[#F9FAFB] rounded-2xl border border-[#E5E7EB] p-7 sm:p-9 flex flex-col justify-between">
              <div>
                <div className="w-11 h-11 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[#D97706] flex items-center justify-center mb-5">
                  <FileText className="w-5 h-5" />
                </div>
                <span className="text-xs font-semibold text-[#D97706] uppercase tracking-wider">Legal Compliance</span>
                <h3 className="text-xl font-bold text-[#0F172A] mt-1 mb-3">
                  Formal Letter Generator
                </h3>
                <p className="text-xs sm:text-sm text-[#4B5563] leading-relaxed">
                  Generates ready-to-print official grievance petitions addressed directly to the responsible Commissioner or Sarpanch, downloadable as legal PDFs.
                </p>
              </div>

              <div className="mt-6 flex flex-wrap gap-1.5">
                {['English', 'हिन्दी', 'मराठी', 'தமிழ்', 'తెలుగు', 'বাংলা'].map((lang) => (
                  <span key={lang} className="px-2 py-0.5 rounded text-[11px] bg-white border border-[#E5E7EB] text-[#4B5563] font-medium">
                    {lang}
                  </span>
                ))}
              </div>
            </div>

            {/* Bento Card 4: Accountability & Upvotes */}
            <div className="md:col-span-2 bg-[#F9FAFB] rounded-2xl border border-[#E5E7EB] p-7 sm:p-9 flex flex-col justify-between">
              <div>
                <div className="w-11 h-11 rounded-xl bg-[#F5F3FF] border border-[#DDD6FE] text-[#7C3AED] flex items-center justify-center mb-5">
                  <ThumbsUp className="w-5 h-5" />
                </div>
                <span className="text-xs font-semibold text-[#7C3AED] uppercase tracking-wider">Democratic Oversight</span>
                <h3 className="text-2xl font-bold text-[#0F172A] mt-1 mb-3">
                  Community Upvotes & Citizen Reputation
                </h3>
                <p className="text-sm text-[#4B5563] leading-relaxed max-w-xl">
                  Empowering neighborhoods to vote on critical civic issues. High-priority upvoted reports appear at the top of the administrative queue, ensuring pressing community problems get resolved first.
                </p>
              </div>

              <div className="mt-6 flex items-center gap-4 pt-4 border-t border-[#E5E7EB]">
                <div className="flex -space-x-2">
                  <div className="w-8 h-8 rounded-full bg-[#0284C7] text-white flex items-center justify-center text-xs font-bold border-2 border-white">DP</div>
                  <div className="w-8 h-8 rounded-full bg-[#16A34A] text-white flex items-center justify-center text-xs font-bold border-2 border-white">SK</div>
                  <div className="w-8 h-8 rounded-full bg-[#F59E0B] text-white flex items-center justify-center text-xs font-bold border-2 border-white">RM</div>
                  <div className="w-8 h-8 rounded-full bg-[#64748B] text-white flex items-center justify-center text-xs font-bold border-2 border-white">
                    {statsLoading ? '...' : formatCompactCount(monthlyCitizensCount > 0 ? monthlyCitizensCount : activeCitizensCount)}
                  </div>
                </div>
                <span className="text-xs font-medium text-[#4B5563]">
                  {statsLoading
                    ? 'Loading active citizen participation...'
                    : monthlyCitizensCount > 0
                      ? `${monthlyCitizensCount.toLocaleString()} active ${monthlyCitizensCount === 1 ? 'citizen' : 'citizens'} participating this month`
                      : activeCitizensCount > 0
                        ? `${activeCitizensCount.toLocaleString()} registered & active citizens on Civic Reporter`
                        : 'Open platform for all citizens in your ward'}
                </span>
              </div>
            </div>

          </div>

        </div>
      </section>

      {/* =========================================================================
          FINAL CALL TO ACTION BANNER
         ========================================================================= */}
      <section className="py-20 sm:py-24 bg-[#F9FAFB]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white rounded-3xl border border-[#E5E7EB] shadow-md p-8 sm:p-14 text-center relative overflow-hidden">
            
            {/* Top decorative line */}
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#0284C7] via-[#38BDF8] to-[#0284C7]" />

            <span className="inline-block text-xs font-semibold uppercase tracking-wider text-[#0284C7] bg-[#F0F9FF] border border-[#BAE6FD] px-3.5 py-1 rounded-full mb-4">
              Get Involved Today
            </span>

            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#0F172A] tracking-tight mb-4">
              Your City Needs Your Eyes. Let's Fix It Together.
            </h2>

            <p className="text-sm sm:text-base text-[#4B5563] max-w-2xl mx-auto mb-8 leading-relaxed">
              Join thousands of proactive citizens improving their local communities. Snap a photo of your neighborhood issue and submit it in under 60 seconds.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4">
              {!isAdmin && (
                <button
                  onClick={() => navigate('/submit')}
                  className="w-full sm:w-auto px-8 py-3.5 bg-[#0284C7] hover:bg-[#0369A1] text-white font-semibold rounded-xl shadow-sm hover:shadow-md transition-all flex items-center justify-center gap-2 text-sm sm:text-base"
                >
                  <Camera className="w-4 h-4" />
                  <span>Report an Issue Now</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}

              <button
                onClick={() => navigate('/dashboard')}
                className="w-full sm:w-auto px-8 py-3.5 bg-[#F9FAFB] hover:bg-[#F3F4F6] text-[#0F172A] font-semibold rounded-xl border border-[#D1D5DB] transition-all text-sm sm:text-base"
              >
                View Live Citizen Dashboard
              </button>
            </div>

            <p className="text-[11px] text-[#9CA3AF] mt-6">
              100% Free · Open Civic Platform · Secure & Privacy-First
            </p>
          </div>
        </div>
      </section>

      {/* =========================================================================
          MODERN SAAS FOOTER
         ========================================================================= */}
      <footer className="bg-white border-t border-[#E5E7EB] py-12 text-[#6B7280]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6 pb-8 border-b border-[#E5E7EB]">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#0284C7] text-white flex items-center justify-center font-bold text-sm shadow-xs">
                CR
              </div>
              <div>
                <span className="font-bold text-[#0F172A] text-base">Civic Reporter</span>
                <span className="block text-[11px] text-[#6B7280]">Smart Public Grievance Platform</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-6 text-xs font-medium text-[#4B5563]">
              <button onClick={() => navigate('/dashboard')} className="hover:text-[#0284C7] transition-colors">Citizen Portal</button>
              <button onClick={() => navigate('/submit')} className="hover:text-[#0284C7] transition-colors">Report Issue</button>
              <button onClick={() => navigate('/my-complaints')} className="hover:text-[#0284C7] transition-colors">Track Complaints</button>
              <button onClick={() => navigate('/admin')} className="hover:text-[#0284C7] transition-colors">Authority Login</button>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#9CA3AF]">
            <p>© {new Date().getFullYear()} Civic Reporter. Built for open citizen empowerment & clean governance.</p>
            <p className="text-center sm:text-right">
              For life-threatening emergencies, please dial emergency services immediately (112 / 100).
            </p>
          </div>
        </div>
      </footer>

    </div>
  );
};

export default Home;
