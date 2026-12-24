import { useState, useEffect, useRef } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { Camera, Home, Info, Map, Activity, ShieldAlert, LogIn, LogOut, User, Menu, X, Shield, User as UserIcon, Bell, Check, Globe, ChevronDown, Sun, Moon, Trophy } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { getNotifications, markNotificationAsRead } from '../services/api';
import toast from 'react-hot-toast';

const Navbar = () => {
  const { user, userData, adminUser, adminData, isAdmin, logout, adminLogout } = useAuth();
  const location = useLocation();
  const isWorkerRoute = location.pathname.startsWith('/worker');
  const showAdminNav = !isWorkerRoute && isAdmin;
  const activeUser = isWorkerRoute ? null : (showAdminNav ? adminUser : user);
  const activeUserData = isWorkerRoute ? null : (showAdminNav ? adminData : userData);
  const { currentLang, changeLanguage, activeLanguage, languages, t } = useLanguage();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const dropdownRef = useRef(null);
  const [showLangMenu, setShowLangMenu] = useState(false);
  const langMenuRef = useRef(null);

  useEffect(() => {
    if (user && !isAdmin) {
      fetchNotifications();
      const interval = setInterval(fetchNotifications, 30000);
      return () => clearInterval(interval);
    }
  }, [user, isAdmin]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowNotifications(false);
      }
      if (langMenuRef.current && !langMenuRef.current.contains(event.target)) {
        setShowLangMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const fetchNotifications = async () => {
    try {
      const res = await getNotifications();
      setNotifications(res.data);
    } catch (err) {
      if (err?.response?.status === 401) {
        // Silently ignore 401 when token is missing/expired
        return;
      }
      console.warn('Notifications fetch error:', err.message);
    }
  };

  const handleRead = async (id) => {
    try {
      await markNotificationAsRead(id);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
    } catch (err) {
       console.error("Failed to mark as read");
    }
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  const handleLogout = async () => {
    try {
      if (isAdmin) {
        await adminLogout();
        toast.success('Admin logged out successfully');
        navigate('/login');
      } else {
        await logout();
        toast.success('Logged out successfully');
        navigate('/');
      }
    } catch (err) {
      console.error(err);
    }
    setMobileOpen(false);
  };

  const closeMobile = () => setMobileOpen(false);

  const navLinkClass = ({ isActive }) =>
    `flex items-center space-x-1.5 px-3 py-2 rounded-lg text-sm transition-colors ${
      isActive 
        ? 'bg-[#F0F9FF] text-[#0284C7] font-semibold' 
        : 'text-[#334155] hover:text-[#0284C7] hover:bg-[#F8FAFC] font-medium'
    }`;

  return (
    <nav className="sticky top-0 w-full z-50 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md border-b border-[#E5E7EB] dark:border-slate-800 transition-colors duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <NavLink to="/" className="flex items-center space-x-2.5" onClick={closeMobile}>
          <div className="w-9 h-9 rounded-lg bg-[#0284C7] flex items-center justify-center text-white shadow-xs">
            <Shield className="w-5 h-5 text-white" />
          </div>
          <div className="flex flex-col">
            <span className="text-lg font-bold tracking-tight text-[#0F172A] leading-tight">
              Civic Reporter
            </span>
            <span className="text-[11px] font-medium text-[#6B7280]">
              Citizen Portal
            </span>
          </div>
        </NavLink>

        {/* Desktop Nav */}
        <div className="hidden md:flex space-x-1.5 items-center">
          <NavLink to="/" end className={navLinkClass}>
            <Home className="w-4 h-4" />
            <span>{t('nav_home')}</span>
          </NavLink>

          <NavLink to="/about" className={navLinkClass}>
            <Info className="w-4 h-4" />
            <span>About</span>
          </NavLink>

          <NavLink to="/leaderboard" className={navLinkClass}>
            <Trophy className="w-4 h-4" />
            <span>Leaderboard</span>
          </NavLink>

          {activeUser && !isAdmin && (
            <NavLink to="/dashboard" className={navLinkClass}>
              <Map className="w-4 h-4" />
              <span>{t('nav_dashboard')}</span>
            </NavLink>
          )}

          {showAdminNav && (
            <>
              <div className="w-px h-5 bg-[#E5E7EB] mx-1" />
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  `flex items-center space-x-1.5 px-3 py-2 rounded-lg text-sm transition-colors ${
                    isActive
                      ? 'bg-rose-50 text-rose-700 border border-rose-200 font-semibold'
                      : 'text-[#334155] hover:text-rose-600 hover:bg-rose-50/50 font-medium'
                  }`
                }
              >
                <ShieldAlert className="w-4 h-4" />
                <span>{t('nav_admin')}</span>
              </NavLink>
            </>
          )}

          {activeUser && !showAdminNav && (
            <NavLink
              to="/submit"
              onClick={(e) => {
                if (window.location.pathname === '/submit') {
                  e.preventDefault();
                  window.location.reload();
                }
              }}
              className="flex items-center space-x-1.5 ml-2 px-3.5 py-2 rounded-lg transition-colors bg-[#0284C7] text-white hover:bg-[#0369A1] shadow-xs text-sm font-semibold"
            >
              <Camera className="w-4 h-4" />
              <span>{t('nav_report')}</span>
            </NavLink>
          )}

          <div className="w-px h-5 bg-[#E5E7EB] dark:bg-slate-700 mx-1.5" />

          {/* Animated Dark Mode Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="relative w-9 h-9 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#334155] dark:text-amber-300 hover:border-[#0284C7] hover:text-[#0284C7] dark:hover:text-amber-200 flex items-center justify-center transition-colors cursor-pointer overflow-hidden"
          >
            <AnimatePresence mode="wait" initial={false}>
              {isDark ? (
                <motion.span
                  key="sun"
                  initial={{ rotate: -90, scale: 0.4, opacity: 0 }}
                  animate={{ rotate: 0, scale: 1, opacity: 1 }}
                  exit={{ rotate: 90, scale: 0.4, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="flex items-center justify-center"
                >
                  <Sun className="w-4 h-4" />
                </motion.span>
              ) : (
                <motion.span
                  key="moon"
                  initial={{ rotate: 90, scale: 0.4, opacity: 0 }}
                  animate={{ rotate: 0, scale: 1, opacity: 1 }}
                  exit={{ rotate: -90, scale: 0.4, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="flex items-center justify-center"
                >
                  <Moon className="w-4 h-4" />
                </motion.span>
              )}
            </AnimatePresence>
          </button>

          {/* Language Selector Dropdown */}
          <div className="relative" ref={langMenuRef}>
            <button
              onClick={() => setShowLangMenu(!showLangMenu)}
              className="flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#334155] hover:text-[#0284C7] hover:bg-[#F0F9FF] border border-[#E5E7EB] hover:border-[#BAE6FD] transition-all cursor-pointer shadow-2xs"
              title="Change Language (English / मराठी / हिंदी)"
            >
              <Globe className="w-3.5 h-3.5 text-[#0284C7]" />
              <span className="hidden sm:inline font-medium">{activeLanguage.name}</span>
              <span className="text-[10px] font-bold text-[#0284C7] bg-[#E0F2FE] px-1.5 py-0.2 rounded sm:hidden uppercase">
                {activeLanguage.code}
              </span>
              <ChevronDown className={`w-3.5 h-3.5 text-[#6B7280] transition-transform ${showLangMenu ? 'rotate-180' : ''}`} />
            </button>

            <AnimatePresence>
              {showLangMenu && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.95 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-xl border border-[#E5E7EB] py-1.5 z-50 text-left overflow-hidden"
                >
                  <div className="px-3 py-1.5 border-b border-[#F3F4F6] text-[10px] font-bold text-[#6B7280] uppercase tracking-wider">
                    Select Language / भाषा
                  </div>
                  {languages.map((lang) => {
                    const isSelected = lang.code === currentLang;
                    return (
                      <button
                        key={lang.code}
                        onClick={() => {
                          changeLanguage(lang.code);
                          setShowLangMenu(false);
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2 text-xs transition-colors cursor-pointer ${
                          isSelected 
                            ? 'bg-[#F0F9FF] text-[#0284C7] font-bold' 
                            : 'text-[#334155] hover:bg-[#F9FAFB] hover:text-[#0F172A]'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-base">{lang.flag}</span>
                          <div className="text-left">
                            <span className="block leading-tight">{lang.nativeName}</span>
                            {lang.name !== lang.nativeName && (
                              <span className="text-[10px] text-[#6B7280] font-normal">{lang.name}</span>
                            )}
                          </div>
                        </div>
                        {isSelected && <Check className="w-4 h-4 text-[#0284C7]" />}
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {activeUser ? (
            <div className="flex items-center space-x-2">
              {/* Notification Bell */}
              {!isAdmin && (
                <div className="relative" ref={dropdownRef}>
                <button
                  onClick={() => setShowNotifications(!showNotifications)}
                  className="p-2 rounded-lg text-[#6B7280] hover:text-[#0F172A] hover:bg-[#F3F4F6] transition-colors relative cursor-pointer"
                  title="Notifications"
                >
                  <Bell className="w-5 h-5" />
                  {unreadCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-[#0284C7] text-[10px] font-bold text-white ring-2 ring-white">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {/* Notifications Dropdown */}
                <AnimatePresence>
                  {showNotifications && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 8, scale: 0.98 }}
                      className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-white border border-[#E5E7EB] shadow-xl rounded-xl overflow-hidden py-1 z-50 origin-top-right"
                    >
                      <div className="px-4 py-3 border-b border-[#E5E7EB] bg-[#F9FAFB] flex justify-between items-center">
                        <h3 className="font-semibold text-sm text-[#0F172A]">Notifications</h3>
                        <span className="text-xs font-medium text-[#0284C7] bg-[#EFF6FF] px-2 py-0.5 rounded-full border border-[#BAE6FD]">
                          {unreadCount} New
                        </span>
                      </div>
                      <div className="max-h-80 overflow-y-auto w-full custom-scrollbar">
                        {notifications.length === 0 ? (
                           <div className="p-6 text-center text-[#9CA3AF] text-sm">No new notifications</div>
                        ) : (
                          <div className="divide-y divide-[#F3F4F6]">
                            {notifications.map(n => (
                              <div key={n.id} className={`p-3.5 flex gap-3 hover:bg-[#F9FAFB] transition-colors ${!n.read ? 'bg-[#F0F9FF]/40' : ''}`}>
                                <div className={`w-2 h-2 mt-1.5 rounded-full shrink-0 ${!n.read ? 'bg-[#0284C7]' : 'bg-transparent'}`} />
                                <div className="flex-1">
                                  <p className={`text-sm ${!n.read ? 'text-[#0F172A] font-medium' : 'text-[#4B5563]'}`}>{n.message}</p>
                                  <p className="text-[11px] text-[#9CA3AF] mt-1">{new Date(n.createdAt).toLocaleString()}</p>
                                </div>
                                {!n.read && (
                                  <button onClick={() => handleRead(n.id)} className="p-1 text-[#9CA3AF] hover:text-[#16A34A] self-start hover:bg-emerald-50 rounded-md transition-colors">
                                    <Check className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              )}

              {/* User Avatar & Name */}
              <button 
                onClick={() => navigate(isAdmin ? '/admin' : '/dashboard')}
                className="flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-[#334155] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
                title={isAdmin ? 'Go to Admin Panel' : 'Go to Dashboard'}
              >
                <div className="w-7 h-7 bg-[#E0F2FE] border border-[#BAE6FD] text-[#0369A1] rounded-full flex items-center justify-center text-xs font-bold">
                  {(activeUserData?.name || (isAdmin ? 'A' : 'U')).charAt(0).toUpperCase()}
                </div>
                <span className="font-medium text-sm text-[#0F172A] max-w-[120px] truncate">
                  {activeUserData?.name || (isAdmin ? 'Admin' : 'User')}
                </span>
              </button>

              <button
                onClick={handleLogout}
                className="flex items-center space-x-1 px-2.5 py-1.5 rounded-lg text-[#6B7280] hover:text-rose-600 hover:bg-rose-50 transition-colors text-sm font-medium cursor-pointer"
                title="Sign out"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden lg:inline">{t('nav_logout')}</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center space-x-2">
              <NavLink
                to="/login"
                className="flex items-center space-x-1.5 px-3.5 py-2 rounded-lg text-sm text-[#334155] hover:text-[#0F172A] hover:bg-[#F3F4F6] transition-colors font-medium"
              >
                <LogIn className="w-4 h-4" />
                <span>{t('nav_login')}</span>
              </NavLink>
              <NavLink
                to="/signup"
                className="flex items-center space-x-1.5 px-4 py-2 rounded-lg text-sm transition-colors bg-[#0284C7] text-white hover:bg-[#0369A1] font-semibold shadow-xs"
              >
                <User className="w-4 h-4" />
                <span>{t('nav_signup')}</span>
              </NavLink>
            </div>
          )}
        </div>

        {/* Mobile Hamburger */}
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="md:hidden p-2 text-[#334155] hover:text-[#0F172A] hover:bg-[#F3F4F6] rounded-lg transition-colors cursor-pointer"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile Menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden border-t border-[#E5E7EB] bg-white px-4 py-3 space-y-1 shadow-md"
          >
            {/* Mobile Language Selector */}
            <div className="py-2 px-1 border-b border-[#E5E7EB] mb-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#6B7280] uppercase tracking-wider mb-2">
                <Globe className="w-3.5 h-3.5 text-[#0284C7]" />
                <span>Select Language / भाषा निवडा</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {languages.map((lang) => {
                  const isSelected = lang.code === currentLang;
                  return (
                    <button
                      key={lang.code}
                      onClick={() => {
                        changeLanguage(lang.code);
                        closeMobile();
                      }}
                      className={`py-1.5 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#0284C7] text-white shadow-xs'
                          : 'bg-[#F9FAFB] text-[#334155] border border-[#E5E7EB] hover:bg-[#F3F4F6]'
                      }`}
                    >
                      <span>{lang.flag}</span>
                      <span>{lang.nativeName}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <NavLink to="/" end className={navLinkClass} onClick={closeMobile}>
              <Home className="w-4 h-4" /><span>{t('nav_home')}</span>
            </NavLink>
            <NavLink to="/about" className={navLinkClass} onClick={closeMobile}>
              <Info className="w-4 h-4" /><span>About</span>
            </NavLink>
            <NavLink to="/leaderboard" className={navLinkClass} onClick={closeMobile}>
              <Trophy className="w-4 h-4" /><span>Leaderboard</span>
            </NavLink>
            <button
              type="button"
              onClick={toggleTheme}
              className="w-full flex items-center space-x-1.5 px-3 py-2 rounded-lg text-sm font-medium text-[#334155] dark:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-[#0284C7]" />}
              <span>{isDark ? 'Light Mode' : 'Dark Mode'}</span>
            </button>
            {activeUser && !isAdmin && (
              <NavLink to="/dashboard" className={navLinkClass} onClick={closeMobile}>
                <Map className="w-4 h-4" /><span>{t('nav_dashboard')}</span>
              </NavLink>
            )}
            {activeUser && !showAdminNav && (
              <NavLink 
                to="/submit" 
                className="flex items-center space-x-1.5 px-3.5 py-2 rounded-lg bg-[#0284C7] text-white font-semibold text-sm shadow-xs"
                onClick={(e) => {
                  if (window.location.pathname === '/submit') {
                    e.preventDefault();
                    window.location.reload();
                  }
                  closeMobile();
                }}
              >
                <Camera className="w-4 h-4" /><span>{t('nav_report')}</span>
              </NavLink>
            )}

            {showAdminNav && (
              <NavLink to="/admin" className={navLinkClass} onClick={closeMobile}>
                <ShieldAlert className="w-4 h-4" /><span>{t('nav_admin')}</span>
              </NavLink>
            )}

            <div className="border-t border-[#E5E7EB] pt-3 mt-2">
              {activeUser ? (
                <div className="space-y-2">
                  <div className="flex items-center space-x-2.5 px-2 py-1 text-[#334155]">
                    <div className="w-8 h-8 bg-[#E0F2FE] border border-[#BAE6FD] text-[#0369A1] rounded-full flex items-center justify-center text-xs font-bold">
                      {(activeUserData?.name || (isAdmin ? 'A' : 'U')).charAt(0).toUpperCase()}
                    </div>
                    <div className="flex flex-col text-left">
                      <span className="font-semibold text-[#0F172A] text-sm leading-tight">{activeUserData?.name || (isAdmin ? 'Admin' : 'User')}</span>
                      <span className={`text-[11px] font-medium flex items-center space-x-1 ${
                        isAdmin ? 'text-rose-600' : 'text-emerald-600'
                      }`}>
                        {isAdmin ? <Shield className="w-3 h-3" /> : <UserIcon className="w-3 h-3" />}
                        <span>{isAdmin ? t('nav_admin') : t('nav_citizen')}</span>
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={handleLogout}
                    className="flex items-center space-x-1.5 px-3 py-2 rounded-lg text-rose-600 hover:bg-rose-50 text-sm font-medium transition-colors w-full cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" /><span>{t('nav_logout')}</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <NavLink to="/login" className={navLinkClass} onClick={closeMobile}>
                    <LogIn className="w-4 h-4" /><span>{t('nav_login')}</span>
                  </NavLink>
                  <NavLink to="/signup" className="flex items-center space-x-1.5 px-3.5 py-2 rounded-lg bg-[#0284C7] text-white font-semibold text-sm shadow-xs" onClick={closeMobile}>
                    <User className="w-4 h-4" /><span>{t('nav_signup')}</span>
                  </NavLink>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
};

export default Navbar;
