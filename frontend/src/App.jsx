import { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { ThemeProvider } from './context/ThemeContext';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import ErrorBoundary from './components/ErrorBoundary';
import Home from './pages/Home';
import AboutUs from './pages/AboutUs';
import Leaderboard from './pages/Leaderboard';
import Submit from './pages/Submit';
import Dashboard from './pages/Dashboard';
import Details from './pages/Details';
import Admin from './pages/Admin';
import Login from './pages/Login';
import Signup from './pages/Signup';
import AuthorityLogin from './pages/authority/Login';
import AuthorityDashboard from './pages/authority/Dashboard';
import AuthorityComplaintDetail from './pages/authority/ComplaintDetail';
import WorkerDashboard from './pages/worker/Dashboard';
// FAB removed — report buttons already exist in Navbar and Dashboard
import SmoothScroll from './components/SmoothScroll';

const ScrollToTop = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname]);

  return null;
};

const AppRoutes = () => {
  const location = useLocation();

  return (
    <ErrorBoundary resetKey={location.pathname}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<AboutUs />} />
        <Route path="/leaderboard" element={<Leaderboard />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/details/:id" element={<Details />} />
        <Route
          path="/submit"
          element={
            <ProtectedRoute>
              <Submit />
            </ProtectedRoute>
          }
        />
        <Route
          path="/my-complaints"
          element={<Navigate to="/dashboard?tab=my" replace />}
        />
        <Route path="/admin/login" element={<Navigate to="/login" replace />} />
        <Route
          path="/admin"
          element={
            <ProtectedRoute requiredRole="admin">
              <Admin />
            </ProtectedRoute>
          }
        />
        <Route path="/authority/login" element={<AuthorityLogin />} />
        <Route path="/authority/dashboard" element={<AuthorityDashboard />} />
        <Route path="/authority/complaint/:id" element={<AuthorityComplaintDetail />} />
        <Route path="/authority/complaints/:id" element={<AuthorityComplaintDetail />} />
        <Route path="/worker" element={<Navigate to="/worker/dashboard" replace />} />
        <Route path="/worker/login" element={<Navigate to="/login" replace />} />
        <Route path="/worker/dashboard" element={<WorkerDashboard />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </ErrorBoundary>
  );
};

// BackgroundEffects replaced by EnhancedBackground component

function App() {
  return (
    <ErrorBoundary>
      <Router>
        <ScrollToTop />
        <ThemeProvider>
          <LanguageProvider>
            <AuthProvider>
              <SmoothScroll>
                <div className="relative min-h-screen bg-[#F9FAFB] dark:bg-[#0B1120] text-[#334155] dark:text-slate-200 font-sans selection:bg-[#E0F2FE] selection:text-[#0284C7] overflow-x-hidden transition-colors duration-300">
                  
                  <Navbar />
                  
                  <main className="relative z-10 w-full h-full">
                    <AppRoutes />
                  </main>
                </div>
              </SmoothScroll>
            </AuthProvider>
          </LanguageProvider>
        </ThemeProvider>
      </Router>
    </ErrorBoundary>
  );
}

export default App;
