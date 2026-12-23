import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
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
} from 'lucide-react';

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
  { number: '01', title: 'Capture', text: 'Take a geotagged photo of the civic issue.' },
  { number: '02', title: 'Analyze', text: 'AI detects the problem, severity, and generates a formal letter.' },
  { number: '03', title: 'Route', text: 'The complaint is sent to the right local authority automatically.' },
  { number: '04', title: 'Resolve', text: 'Track progress in real time until the issue is verified as fixed.' },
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
  return (
    <div className="min-h-screen bg-[#F9FAFB] text-[#334155]">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#F0F9FF] via-white to-[#E0F2FE]/60 border-b border-[#E5E7EB]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 text-center">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-[#BAE6FD] text-[#0284C7] text-xs font-semibold shadow-2xs mb-6"
          >
            <Shield className="w-3.5 h-3.5" />
            <span>About Civic Reporter</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.05 }}
            className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#0F172A] max-w-3xl mx-auto leading-tight"
          >
            Bridging Citizens and Municipal Authorities Through AI
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.1 }}
            className="mt-5 text-base sm:text-lg text-[#475569] max-w-2xl mx-auto leading-relaxed"
          >
            Civic Reporter empowers communities to report urban infrastructure issues effortlessly,
            turning everyday observations into verified, actionable complaints routed directly to
            the right authorities.
          </motion.p>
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
            className="bg-white rounded-2xl border border-[#E5E7EB] p-7 shadow-xs"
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
            className="bg-white rounded-2xl border border-[#E5E7EB] p-7 shadow-xs"
          >
            <div className="w-10 h-10 rounded-xl bg-[#E0F2FE] text-[#0284C7] flex items-center justify-center mb-4">
              <Users className="w-5 h-5" />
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

      {/* How It Works */}
      <section className="bg-white border-y border-[#E5E7EB] py-14 sm:py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">How It Works</h2>
            <p className="mt-2 text-sm sm:text-base text-[#64748B]">
              Four simple steps from spotting an issue to seeing it resolved.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {steps.map((step, idx) => (
              <motion.div
                key={step.number}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.35, delay: idx * 0.06 }}
                className="p-5 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB]"
              >
                <span className="text-xs font-bold text-[#0284C7] bg-[#E0F2FE] px-2.5 py-1 rounded-full">
                  Step {step.number}
                </span>
                <h3 className="mt-3 text-lg font-bold text-[#0F172A]">{step.title}</h3>
                <p className="mt-1.5 text-sm text-[#475569] leading-relaxed">{step.text}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Key Features */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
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
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-14 sm:pb-16">
        <div className="text-center mb-10">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">Meet Our Team</h2>
          <p className="mt-2 text-sm sm:text-base text-[#64748B]">
            The developers behind Civic Reporter.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
          {teamMembers.map((member, idx) => (
            <motion.div
              key={member.name}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.35, delay: idx * 0.05 }}
              className="bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden shadow-xs hover:shadow-lg hover:border-[#BAE6FD] transition-all flex flex-col"
            >
              <div className="w-full h-72 bg-[#E0F2FE] overflow-hidden flex items-center justify-center">
                <img
                  src={member.image}
                  alt={member.name}
                  className="w-full h-full object-cover object-top"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                    e.currentTarget.nextElementSibling.style.display = 'flex';
                  }}
                />
                <span
                  style={{ display: 'none' }}
                  className="w-full h-full items-center justify-center text-4xl font-bold text-[#0284C7]"
                >
                  {member.initials}
                </span>
              </div>
              <div className="p-6 text-center flex-1 flex flex-col">
                <h3 className="text-lg font-bold text-[#0F172A] leading-snug">
                  {member.name}
                </h3>
                <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-[#0284C7]">
                  {member.role}
                </p>
                <p className="mt-3 text-sm text-[#475569] leading-relaxed">
                  {member.bio}
                </p>
              </div>
            </motion.div>
          ))}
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
    </div>
  );
};

export default AboutUs;
