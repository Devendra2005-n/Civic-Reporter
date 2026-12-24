import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Trophy,
  Award,
  Clock,
  CheckCircle2,
  MapPin,
  ArrowRight,
  Loader2,
  AlertCircle,
  TrendingUp,
} from 'lucide-react';
import { getComplaints } from '../services/api';

const SORT_OPTIONS = [
  { id: 'completionRate', label: 'Completion Rate', icon: TrendingUp },
  { id: 'avgHours', label: 'Fastest Resolution', icon: Clock },
  { id: 'resolved', label: 'Most Resolved', icon: CheckCircle2 },
];

const getAreaName = (c) => {
  return (
    c?.authorityInfo?.name ||
    c?.authorityName ||
    c?.ward ||
    c?.location?.city ||
    c?.city ||
    c?.location?.district ||
    (c?.locationAddress ? c.locationAddress.split(',').slice(-2, -1)[0]?.trim() : '') ||
    'Unassigned Area'
  );
};

const getResolutionHours = (c) => {
  if (!c?.createdAt) return null;
  const resolvedDate = c?.resolvedAt || c?.updatedAt;
  if (!resolvedDate) return null;
  const start = new Date(c.createdAt).getTime();
  const end = new Date(resolvedDate).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return null;
  return (end - start) / (1000 * 60 * 60);
};

const formatAvgTime = (hours) => {
  if (hours == null || !Number.isFinite(hours)) return '—';
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))}m`;
  if (hours < 24) return `${hours.toFixed(1)}h`;
  return `${(hours / 24).toFixed(1)}d`;
};

const medalStyles = [
  {
    ring: 'border-amber-400/70',
    badge: 'bg-amber-400 text-slate-950',
    glow: 'shadow-amber-400/20',
    label: '#1 Gold',
  },
  {
    ring: 'border-slate-300/70',
    badge: 'bg-slate-200 text-slate-900',
    glow: 'shadow-slate-300/20',
    label: '#2 Silver',
  },
  {
    ring: 'border-orange-400/70',
    badge: 'bg-orange-400 text-slate-950',
    glow: 'shadow-orange-400/20',
    label: '#3 Bronze',
  },
];

const Leaderboard = () => {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sortBy, setSortBy] = useState('completionRate');

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        setLoading(true);
        setError('');
        const res = await getComplaints();
        const data = Array.isArray(res?.data) ? res.data : res?.data?.complaints || [];
        if (active) setComplaints(data);
      } catch (err) {
        if (active) {
          setError(err?.response?.data?.message || 'Could not load leaderboard data right now.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const wards = useMemo(() => {
    const map = new Map();
    for (const c of complaints) {
      const name = getAreaName(c);
      if (!map.has(name)) {
        map.set(name, {
          name,
          total: 0,
          resolved: 0,
          pending: 0,
          hoursSum: 0,
          hoursCount: 0,
        });
      }
      const entry = map.get(name);
      entry.total += 1;
      const status = String(c?.status || '').toLowerCase();
      if (status === 'resolved' || status === 'closed') {
        entry.resolved += 1;
        const hrs = getResolutionHours(c);
        if (hrs != null) {
          entry.hoursSum += hrs;
          entry.hoursCount += 1;
        }
      } else {
        entry.pending += 1;
      }
    }

    const list = Array.from(map.values()).map((w) => ({
      ...w,
      completionRate: w.total > 0 ? Math.round((w.resolved / w.total) * 100) : 0,
      avgHours: w.hoursCount > 0 ? w.hoursSum / w.hoursCount : null,
    }));

    return list.sort((a, b) => {
      if (sortBy === 'avgHours') {
        const ah = a.avgHours ?? Number.POSITIVE_INFINITY;
        const bh = b.avgHours ?? Number.POSITIVE_INFINITY;
        return ah - bh || b.completionRate - a.completionRate;
      }
      if (sortBy === 'resolved') {
        return b.resolved - a.resolved || b.completionRate - a.completionRate;
      }
      return b.completionRate - a.completionRate || b.resolved - a.resolved;
    });
  }, [complaints, sortBy]);

  const topThree = wards.slice(0, 3);

  return (
    <div className="min-h-screen bg-[#F9FAFB] dark:bg-[#0B1120] text-[#334155] dark:text-slate-200 transition-colors duration-300">
      {/* Hero */}
      <section className="relative overflow-hidden bg-[#0F172A] text-white border-b border-slate-800">
        <div className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-[#0284C7]/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-amber-400/15 blur-3xl" />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 text-center">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-amber-300 text-xs font-semibold mb-5"
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>Civic Accountability Leaderboard</span>
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white max-w-3xl mx-auto leading-tight"
          >
            Public Ward &amp; Area{' '}
            <span className="bg-gradient-to-r from-[#38BDF8] to-cyan-300 bg-clip-text text-transparent">
              Rankings
            </span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mt-4 text-sm sm:text-base text-slate-300 max-w-2xl mx-auto"
          >
            Live performance rankings calculated directly from submitted complaints, comparing
            completion rate, total resolved issues, and average resolution time.
          </motion.p>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-[#64748B] dark:text-slate-400">
            <Loader2 className="w-8 h-8 animate-spin text-[#0284C7] mb-3" />
            <p className="text-sm font-medium">Calculating ward rankings from complaints…</p>
          </div>
        ) : error ? (
          <div className="max-w-xl mx-auto rounded-2xl bg-white dark:bg-[#0F172A] border border-rose-200 dark:border-rose-900/50 p-8 text-center">
            <AlertCircle className="w-8 h-8 text-rose-500 mx-auto mb-3" />
            <h2 className="text-lg font-bold text-[#0F172A] dark:text-white">Unable to Load Rankings</h2>
            <p className="mt-2 text-sm text-[#475569] dark:text-slate-400">{error}</p>
          </div>
        ) : wards.length === 0 ? (
          <div className="max-w-xl mx-auto rounded-2xl bg-white dark:bg-[#0F172A] border border-[#E5E7EB] dark:border-slate-800 p-10 text-center">
            <MapPin className="w-9 h-9 text-[#0284C7] mx-auto mb-3" />
            <h2 className="text-xl font-bold text-[#0F172A] dark:text-white">No Ward Data Yet</h2>
            <p className="mt-2 text-sm text-[#475569] dark:text-slate-400">
              Once complaints are submitted, ward and authority rankings will appear here automatically.
            </p>
            <Link
              to="/submit"
              className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0284C7] text-white text-sm font-semibold hover:bg-[#0369A1] transition-colors"
            >
              <span>Report an Issue</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <>
            {/* Top 3 Podium */}
            {topThree.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-10">
                {topThree.map((ward, idx) => {
                  const style = medalStyles[idx];
                  return (
                    <motion.div
                      key={ward.name}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.4, delay: idx * 0.08 }}
                      whileHover={{ y: -5 }}
                      className={`rounded-2xl bg-white dark:bg-[#0F172A] border-2 ${style.ring} p-6 shadow-lg ${style.glow} transition-all`}
                    >
                      <div className="flex items-center justify-between mb-4">
                        <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${style.badge}`}>
                          {style.label}
                        </span>
                        <Award className="w-5 h-5 text-[#0284C7]" />
                      </div>
                      <h3 className="text-lg font-bold text-[#0F172A] dark:text-white truncate" title={ward.name}>
                        {ward.name}
                      </h3>
                      <div className="mt-4 flex items-end justify-between">
                        <div>
                          <div className="text-3xl font-extrabold text-[#0284C7]">
                            {ward.completionRate}%
                          </div>
                          <div className="text-xs text-[#64748B] dark:text-slate-400">
                            Completion Rate
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-sm font-bold text-[#0F172A] dark:text-white">
                            {formatAvgTime(ward.avgHours)}
                          </div>
                          <div className="text-xs text-[#64748B] dark:text-slate-400">Avg Time</div>
                        </div>
                      </div>
                      <div className="mt-4 h-2 w-full rounded-full bg-[#E5E7EB] dark:bg-slate-800 overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${ward.completionRate}%` }}
                          transition={{ duration: 0.8, delay: 0.15 + idx * 0.1 }}
                          className="h-full rounded-full bg-gradient-to-r from-[#0284C7] to-cyan-400"
                        />
                      </div>
                      <p className="mt-3 text-xs text-[#64748B] dark:text-slate-400">
                        {ward.resolved} resolved out of {ward.total} complaints
                      </p>
                    </motion.div>
                  );
                })}
              </div>
            )}

            {/* Sort Controls */}
            <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
              <h2 className="text-xl font-bold text-[#0F172A] dark:text-white">
                All Ranked Areas ({wards.length})
              </h2>
              <div className="flex flex-wrap gap-2">
                {SORT_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = sortBy === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSortBy(opt.id)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                        active
                          ? 'bg-[#0284C7] text-white shadow-sm'
                          : 'bg-white dark:bg-[#0F172A] text-[#334155] dark:text-slate-300 border border-[#E5E7EB] dark:border-slate-700 hover:border-[#0284C7]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Animated Ranking List */}
            <div className="space-y-3">
              <AnimatePresence>
                {wards.map((ward, idx) => (
                  <motion.div
                    layout
                    key={ward.name}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                    className="rounded-2xl bg-white dark:bg-[#0F172A] border border-[#E5E7EB] dark:border-slate-800 p-4 sm:p-5 shadow-xs hover:shadow-md hover:border-[#BAE6FD] dark:hover:border-[#0284C7]/60 transition-colors"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                      <div className="flex items-center gap-3 sm:w-1/3 min-w-0">
                        <span className="w-9 h-9 rounded-full bg-[#F0F9FF] dark:bg-slate-800 text-[#0284C7] dark:text-[#38BDF8] font-extrabold text-sm flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <h3 className="font-bold text-sm sm:text-base text-[#0F172A] dark:text-white truncate">
                            {ward.name}
                          </h3>
                          <p className="text-xs text-[#64748B] dark:text-slate-400">
                            {ward.total} total • {ward.pending} open
                          </p>
                        </div>
                      </div>

                      <div className="flex-1">
                        <div className="flex justify-between text-xs font-semibold mb-1.5">
                          <span className="text-[#475569] dark:text-slate-300">Completion Rate</span>
                          <span className="text-[#0284C7] dark:text-[#38BDF8]">{ward.completionRate}%</span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-[#E5E7EB] dark:bg-slate-800 overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            whileInView={{ width: `${ward.completionRate}%` }}
                            viewport={{ once: true }}
                            transition={{ duration: 0.7 }}
                            className="h-full rounded-full bg-gradient-to-r from-[#0284C7] to-cyan-400"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-6 sm:w-44 shrink-0 text-sm">
                        <div className="text-center">
                          <div className="font-bold text-emerald-600 dark:text-emerald-400">
                            {ward.resolved}
                          </div>
                          <div className="text-[11px] text-[#64748B] dark:text-slate-400">Resolved</div>
                        </div>
                        <div className="text-center">
                          <div className="font-bold text-[#0F172A] dark:text-white">
                            {formatAvgTime(ward.avgHours)}
                          </div>
                          <div className="text-[11px] text-[#64748B] dark:text-slate-400">Avg Time</div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default Leaderboard;
