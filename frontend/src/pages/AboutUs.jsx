import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Shield,
  Camera,
  MapPin,
  Brain,
  Users,
  CheckCircle2,
  ArrowRight,
  Globe,
  Clock,
  FileText,
  ChevronDown,
  X,
  Sparkles,
  Wrench,
  Building2,
  UserCheck,
} from 'lucide-react';

const stats = [
  { label: 'AI Issue Classes', value: '12+', detail: 'Potholes, garbage, drainage, streetlights & more' },
  { label: 'Indian Languages', value: '13+', detail: 'English, Hindi, Marathi & regional support' },
  { label: 'Role Portals', value: '4', detail: 'Citizens, Admins, Authorities & Field Workers' },
  { label: 'Resolution Flow', value: 'Real-Time', detail: 'Live timeline tracking with proof images' },
];

const features = [
  {
    icon: Camera,
    title: 'One-Click Reporting',
    description:
      'Snap a photo of potholes, garbage dumps, broken streetlights, or drainage issues and drop a map pin in seconds.',
  },
  {
    icon: Brain,
    title: 'AI-Powered Verification',
    description:
      'Computer vision and Gemini AI automatically detect the issue type, assess severity, and draft a formal complaint letter.',
  },
  {
    icon: MapPin,
    title: 'Smart Authority Routing',
    description:
      'GPS and reverse geocoding automatically identify the responsible Gram Panchayat, Municipal Council, or Corporation.',
  },
  {
    icon: Clock,
    title: 'Real-Time Tracking',
    description:
      'Follow every complaint from submission to resolution with live status timelines, worker updates, and proof images.',
  },
  {
    icon: Globe,
    title: 'Multi-Language Support',
    description:
      'Submit and view complaints in English, Hindi, Marathi, and additional Indian languages so everyone can participate.',
  },
  {
    icon: FileText,
    title: 'Transparent Records',
    description:
      'Download formatted PDF complaint letters, upvote critical community issues, and track authority accountability.',
  },
];

const steps = [
  {
    number: '01',
    title: 'Capture',
    text: 'Take a geotagged photo of the civic issue.',
    detail: 'Use the built-in geotag camera or upload a photo with GPS coordinates automatically attached for accurate pinpointing.',
  },
  {
    number: '02',
    title: 'Analyze',
    text: 'AI detects the problem, severity, and generates a formal letter.',
    detail: 'Our ONNX vision model and Gemini AI verify the image is a real civic issue, classify it, and draft a properly addressed complaint.',
  },
  {
    number: '03',
    title: 'Route',
    text: 'The complaint is sent to the right local authority automatically.',
    detail: 'Reverse geocoding maps the location to the responsible Gram Panchayat, Municipal Council, or Corporation with no guesswork.',
  },
  {
    number: '04',
    title: 'Resolve',
    text: 'Track progress in real time until the issue is verified as fixed.',
    detail: 'Authorities assign field workers who upload after-fix proof photos. Citizens get live status updates from Pending to Resolved.',
  },
];

const roleTabs = [
  {
    id: 'citizens',
    label: 'For Citizens',
    icon: UserCheck,
    title: 'Effortless reporting with full transparency',
    points: [
      'Report civic issues with just a photo and map location.',
      'Auto-generated formal complaint letters in your preferred language.',
      'Upvote nearby issues to raise priority in your community.',
      'Download PDF letters and track every status update in real time.',
    ],
  },
  {
    id: 'authorities',
    label: 'For Authorities',
    icon: Building2,
    title: 'Structured, AI-verified complaints ready for action',
    points: [
      'Filter complaints by severity, category, and geographic area.',
      'View interactive maps showing issue hotspots across wards.',
      'Verify, reject, or assign complaints to field workers directly.',
      'Review analytics charts and maintain a complete audit trail.',
    ],
  },
  {
    id: 'workers',
    label: 'For Field Workers',
    icon: Wrench,
    title: 'Clear assignments and simple resolution proof',
    points: [
      'Receive assigned complaints with exact GPS coordinates and photos.',
      'Update task status directly from the dedicated worker dashboard.',
      'Upload after-resolution proof images for AI & admin verification.',
      'Close the loop quickly so citizens see real results on the ground.',
    ],
  },
];

const faqs = [
  {
    question: 'Do I need to write a formal complaint letter myself?',
    answer:
      'No. Once you upload a photo and select the location, AI automatically detects the issue type, assesses severity, and drafts a formal complaint letter addressed to the right authority.',
  },
  {
    question: 'How does Civic Reporter know which authority to notify?',
    answer:
      'It uses GPS coordinates and reverse geocoding to determine whether the location falls under a Gram Panchayat, Municipal Council, or Municipal Corporation.',
  },
  {
    question: 'Can I track my complaint after submitting it?',
    answer:
      'Yes. Every complaint has a live timeline showing status changes (Pending, In Progress, Resolved), admin remarks, and proof images once resolved.',
  },
  {
    question: 'Which languages are supported?',
    answer:
      'The platform supports English, Hindi, Marathi, and 13+ Indian languages for viewing and generating complaint letters.',
  },
];

const teamMembers = [
  {
    name: 'Devendra Nimbalkar',
    initials: 'DN',
    image: '/team/devendra.jpeg',
    role: 'Full-Stack Developer & Project Lead',
    bio: 'Led system architecture, backend API integration, and core workflow coordination across citizen and authority portals.',
  },
  {
    name: 'Om Lad',
    initials: 'OL',
    image: '/team/om.jpeg',
    role: 'AI & ML Engineer',
    bio: 'Built and integrated automated issue detection, image verification, and smart classification pipelines.',
  },
  {
    name: 'Pranav Yadav',
    initials: 'PY',
    image: '/team/pranav.jpeg',
    role: 'Frontend Developer',
    bio: 'Crafted responsive user interfaces, interactive dashboards, and smooth user experiences across devices.',
  },
  {
    name: 'Manish Patil',
    initials: 'MP',
    image: '/team/manish.jpeg',
    role: 'Backend & Database Developer',
    bio: 'Designed database schemas, authentication flows, and reliable REST endpoints for real-time tracking.',
  },
  {
    name: 'Parth Chavan',
    initials: 'PC',
    image: '/team/parth.jpeg',
    role: 'UI/UX & Integration Developer',
    bio: 'Focused on geolocation mapping, multi-language support, testing, and overall polish of the platform.',
  },
];

const AboutUs = () => {
  const [activeStep, setActiveStep] = useState(0);
  const [activeTab, setActiveTab] = useState('citizens');
  const [openFaq, setOpenFaq] = useState(0);
  const [selectedMember, setSelectedMember] = useState(null);

  const currentRole = roleTabs.find((tab) => tab.id === activeTab) || roleTabs[0];

  return (
    <div className="min-h-screen bg-[#F9FAFB] text-[#334155]">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-[#0F172A] text-white border-b border-slate-800">
        <div className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-[#0284C7]/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-cyan-400/20 blur-3xl" />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28 text-center">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-[#7DD3FC] text-xs font-semibold mb-6"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>About Civic Reporter</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.05 }}
            className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white max-w-3xl mx-auto leading-tight"
          >
            Bridging Citizens and Municipal Authorities{' '}
            <span className="bg-gradient-to-r from-[#38BDF8] to-cyan-300 bg-clip-text text-transparent">
              Through AI
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.1 }}
            className="mt-5 text-base sm:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed"
          >
            Civic Reporter empowers communities to report urban infrastructure issues effortlessly,
            turning everyday observations into verified, actionable complaints routed directly to
            the right authorities.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.15 }}
            className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3"
          >
            <Link
              to="/submit"
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#0284C7] text-white font-semibold text-sm hover:bg-[#0369A1] transition-colors shadow-lg shadow-[#0284C7]/25"
            >
              <span>Report an Issue</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href="#team"
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-white/10 backdrop-blur-md text-white font-semibold text-sm border border-white/20 hover:bg-white/20 transition-colors"
            >
              <Users className="w-4 h-4" />
              <span>Meet Our Team</span>
            </a>
          </motion.div>
        </div>
      </section>

      {/* Stats Strip */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 -mt-10 relative z-10">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map((stat, idx) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.3, delay: idx * 0.05 }}
              whileHover={{ y: -4 }}
              className="bg-white/85 backdrop-blur-md rounded-2xl border border-[#E5E7EB] p-5 shadow-md hover:border-[#38BDF8] hover:shadow-lg transition-all text-center"
            >
              <div className="text-2xl sm:text-3xl font-extrabold bg-gradient-to-r from-[#0284C7] to-cyan-500 bg-clip-text text-transparent">
                {stat.value}
              </div>
              <div className="mt-1 text-xs sm:text-sm font-bold text-[#0F172A]">{stat.label}</div>
              <p className="mt-1 text-[11px] sm:text-xs text-[#64748B] leading-snug">{stat.detail}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Mission & Vision */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="grid md:grid-cols-2 gap-6">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.4 }}
            className="bg-white rounded-2xl border border-[#E5E7EB] p-7 shadow-xs hover:border-[#BAE6FD] transition-colors"
          >
            <div className="w-10 h-10 rounded-xl bg-[#E0F2FE] text-[#0284C7] flex items-center justify-center mb-4">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold text-[#0F172A] mb-2">Our Mission</h2>
            <p className="text-[#475569] leading-relaxed text-sm sm:text-base">
              To make civic issue reporting simple, standardized, and transparent. By removing the
              friction of manual complaint drafting and unclear jurisdiction, we help citizens speak
              up and enable authorities to respond faster and more effectively.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.4, delay: 0.08 }}
            className="bg-white rounded-2xl border border-[#E5E7EB] p-7 shadow-xs hover:border-[#BAE6FD] transition-colors"
          >
            <div className="w-10 h-10 rounded-xl bg-[#E0F2FE] text-[#0284C7] flex items-center justify-center mb-4">
              <Shield className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold text-[#0F172A] mb-2">Our Vision</h2>
            <p className="text-[#475569] leading-relaxed text-sm sm:text-base">
              Safer, cleaner, and smarter neighborhoods built on collaboration between residents,
              field workers, and local governance—supported by real-time tracking, AI verification,
              and open accountability.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Interactive How It Works */}
      <section className="bg-white border-y border-[#E5E7EB] py-14 sm:py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">How It Works</h2>
            <p className="mt-2 text-sm sm:text-base text-[#64748B]">
              Click any step below to explore how a report moves from photo to resolution.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {steps.map((step, idx) => {
              const isSelected = activeStep === idx;
              return (
                <button
                  key={step.number}
                  type="button"
                  onClick={() => setActiveStep(idx)}
                  className={`text-left p-5 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#F0F9FF] border-[#0284C7] shadow-sm ring-1 ring-[#0284C7]/20'
                      : 'bg-[#F9FAFB] border-[#E5E7EB] hover:border-[#BAE6FD]'
                  }`}
                >
                  <span
                    className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                      isSelected ? 'bg-[#0284C7] text-white' : 'bg-[#E0F2FE] text-[#0284C7]'
                    }`}
                  >
                    Step {step.number}
                  </span>
                  <h3 className="mt-3 text-lg font-bold text-[#0F172A]">{step.title}</h3>
                  <p className="mt-1.5 text-sm text-[#475569] leading-relaxed">{step.text}</p>
                </button>
              );
            })}
          </div>
          <AnimatePresence mode="wait">
            <motion.div
              key={activeStep}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="mt-6 rounded-xl bg-[#F0F9FF] border border-[#BAE6FD] p-5 text-sm sm:text-base text-[#0F172A]"
            >
              <span className="font-bold text-[#0284C7]">
                Step {steps[activeStep].number} — {steps[activeStep].title}:
              </span>{' '}
              {steps[activeStep].detail}
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* Interactive Role Tabs */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="text-center mb-8">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">Built for Everyone</h2>
          <p className="mt-2 text-sm sm:text-base text-[#64748B]">
            Switch tabs to see how each role uses Civic Reporter.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2 mb-6">
          {roleTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#0284C7] text-white shadow-sm'
                    : 'bg-white text-[#334155] border border-[#E5E7EB] hover:border-[#BAE6FD] hover:text-[#0284C7]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
        <AnimatePresence mode="wait">
          <motion.div
            key={currentRole.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22 }}
            className="bg-white rounded-2xl border border-[#E5E7EB] p-6 sm:p-8 shadow-xs max-w-3xl mx-auto"
          >
            <h3 className="text-lg sm:text-xl font-bold text-[#0F172A] mb-4">
              {currentRole.title}
            </h3>
            <ul className="space-y-3">
              {currentRole.points.map((point) => (
                <li key={point} className="flex items-start gap-3 text-sm sm:text-base text-[#475569]">
                  <CheckCircle2 className="w-5 h-5 text-[#0284C7] shrink-0 mt-0.5" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </motion.div>
        </AnimatePresence>
      </section>

      {/* Key Features */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-14 sm:pb-16">
        <div className="text-center mb-10">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">What Makes Us Different</h2>
          <p className="mt-2 text-sm sm:text-base text-[#64748B]">
            Built with modern web and AI tools to serve citizens, admins, and field workers alike.
          </p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((feature, idx) => {
            const Icon = feature.icon;
            return (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.35, delay: idx * 0.05 }}
                whileHover={{ y: -4 }}
                className="bg-white rounded-2xl border border-[#E5E7EB] p-6 shadow-xs hover:shadow-md hover:border-[#BAE6FD] transition-all"
              >
                <div className="w-10 h-10 rounded-xl bg-[#F0F9FF] text-[#0284C7] flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-[#0F172A] mb-1.5">{feature.title}</h3>
                <p className="text-sm text-[#475569] leading-relaxed">{feature.description}</p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Meet the Team */}
      <section id="team" className="relative overflow-hidden bg-[#0F172A] text-white py-16 sm:py-20 mb-14 sm:mb-16 scroll-mt-16">
        <div className="pointer-events-none absolute top-0 left-1/4 w-96 h-96 rounded-full bg-[#0284C7]/15 blur-3xl" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-white">Meet Our Team</h2>
            <p className="mt-2 text-sm sm:text-base text-slate-300">
              Click any card to view full details about the developers behind Civic Reporter.
            </p>
          </div>
          {/* Row 1: First 3 Team Members */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-7 mb-7">
            {teamMembers.slice(0, 3).map((member, idx) => (
              <motion.button
                key={member.name}
                type="button"
                onClick={() => setSelectedMember(member)}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.35, delay: idx * 0.05 }}
                whileHover={{ y: -5 }}
                className="group text-left bg-white/5 backdrop-blur-md rounded-2xl border border-white/10 overflow-hidden shadow-lg hover:border-[#38BDF8]/60 hover:bg-white/10 transition-all flex flex-col cursor-pointer"
              >
                <div className="relative w-full h-80 sm:h-96 bg-slate-800 overflow-hidden flex items-center justify-center">
                  <img
                    src={member.image}
                    alt={member.name}
                    className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                      e.currentTarget.nextElementSibling.style.display = 'flex';
                    }}
                  />
                  <span
                    style={{ display: 'none' }}
                    className="w-full h-full items-center justify-center text-4xl font-bold text-[#7DD3FC] bg-slate-800"
                  >
                    {member.initials}
                  </span>
                  <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-end p-3">
                    <span className="text-[11px] font-semibold text-white bg-black/50 backdrop-blur-xs px-2.5 py-1 rounded-full">
                      View profile
                    </span>
                  </div>
                </div>
                <div className="p-6 text-center flex-1 flex flex-col w-full">
                  <h3 className="text-lg font-bold text-white leading-snug">
                    {member.name}
                  </h3>
                  <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-[#38BDF8]">
                    {member.role}
                  </p>
                  <p className="mt-3 text-sm text-slate-300 leading-relaxed">
                    {member.bio}
                  </p>
                </div>
              </motion.button>
            ))}
          </div>

          {/* Row 2: Remaining Team Members Centered */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-7 max-w-4xl mx-auto">
            {teamMembers.slice(3).map((member, idx) => (
              <motion.button
                key={member.name}
                type="button"
                onClick={() => setSelectedMember(member)}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.35, delay: idx * 0.05 }}
                whileHover={{ y: -5 }}
                className="group text-left bg-white/5 backdrop-blur-md rounded-2xl border border-white/10 overflow-hidden shadow-lg hover:border-[#38BDF8]/60 hover:bg-white/10 transition-all flex flex-col cursor-pointer"
              >
                <div className="relative w-full h-80 sm:h-96 bg-slate-800 overflow-hidden flex items-center justify-center">
                  <img
                    src={member.image}
                    alt={member.name}
                    className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                      e.currentTarget.nextElementSibling.style.display = 'flex';
                    }}
                  />
                  <span
                    style={{ display: 'none' }}
                    className="w-full h-full items-center justify-center text-4xl font-bold text-[#7DD3FC] bg-slate-800"
                  >
                    {member.initials}
                  </span>
                  <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-end p-3">
                    <span className="text-[11px] font-semibold text-white bg-black/50 backdrop-blur-xs px-2.5 py-1 rounded-full">
                      View profile
                    </span>
                  </div>
                </div>
                <div className="p-6 text-center flex-1 flex flex-col w-full">
                  <h3 className="text-lg font-bold text-white leading-snug">
                    {member.name}
                  </h3>
                  <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-[#38BDF8]">
                    {member.role}
                  </p>
                  <p className="mt-3 text-sm text-slate-300 leading-relaxed">
                    {member.bio}
                  </p>
                </div>
              </motion.button>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive FAQ Accordion */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-14 sm:pb-16">
        <div className="text-center mb-8">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">Frequently Asked Questions</h2>
          <p className="mt-2 text-sm sm:text-base text-[#64748B]">
            Quick answers about how Civic Reporter works.
          </p>
        </div>
        <div className="space-y-3">
          {faqs.map((faq, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={faq.question}
                className="bg-white rounded-xl border border-[#E5E7EB] overflow-hidden shadow-2xs"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                  className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left font-semibold text-sm sm:text-base text-[#0F172A] hover:bg-[#F9FAFB] transition-colors cursor-pointer"
                >
                  <span>{faq.question}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#0284C7] shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <p className="px-5 pb-4 text-sm text-[#475569] leading-relaxed border-t border-[#F3F4F6] pt-3">
                        {faq.answer}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 sm:pb-20">
        <div className="rounded-2xl bg-[#0284C7] text-white p-8 sm:p-12 text-center shadow-sm">
          <h2 className="text-2xl sm:text-3xl font-bold">Ready to Make a Difference?</h2>
          <p className="mt-3 text-sm sm:text-base text-[#E0F2FE] max-w-xl mx-auto">
            Join citizens using Civic Reporter to keep their communities clean, safe, and
            well-maintained.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              to="/submit"
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-white text-[#0284C7] font-semibold text-sm hover:bg-[#F0F9FF] transition-colors shadow-xs"
            >
              <span>Report an Issue</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#0369A1] text-white font-semibold text-sm hover:bg-[#075985] transition-colors border border-white/20"
            >
              <span>Explore Dashboard</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Team Member Modal */}
      <AnimatePresence>
        {selectedMember && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedMember(null)}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0, y: 12 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0, y: 12 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="relative bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-[#E5E7EB]"
            >
              <button
                type="button"
                onClick={() => setSelectedMember(null)}
                aria-label="Close modal"
                className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-white/90 text-[#0F172A] hover:bg-white shadow-md flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="w-full max-h-[60vh] bg-[#F1F5F9] overflow-hidden flex items-center justify-center">
                <img
                  src={selectedMember.image}
                  alt={selectedMember.name}
                  className="w-full h-full object-contain max-h-[60vh]"
                />
              </div>
              <div className="p-6 text-center">
                <h3 className="text-xl font-bold text-[#0F172A]">{selectedMember.name}</h3>
                <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-[#0284C7]">
                  {selectedMember.role}
                </p>
                <p className="mt-3 text-sm text-[#475569] leading-relaxed">{selectedMember.bio}</p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default AboutUs;
