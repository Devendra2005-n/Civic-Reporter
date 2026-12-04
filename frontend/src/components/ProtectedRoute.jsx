import { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const ProtectedRoute = ({ children, requiredRole }) => {
  const {
    user,
    userData,
    loading,
    adminUser,
    adminLoading,
    isAdminAuthenticated,
  } = useAuth();

  const isAdminRoute = requiredRole === 'admin';

  useEffect(() => {
    if (isAdminRoute && isAdminAuthenticated && typeof window !== 'undefined') {
      sessionStorage.setItem('civicAdminTab', '1');
    }
  }, [isAdminRoute, isAdminAuthenticated]);

  if (isAdminRoute) {
    if (adminLoading) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC]">
          <div className="w-10 h-10 border-4 border-[#0284C7] border-t-transparent rounded-full animate-spin" />
        </div>
      );
    }

    if (!adminUser || !isAdminAuthenticated) {
      return <Navigate to="/login" replace />;
    }

    return children;
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC]">
        <div className="w-10 h-10 border-4 border-[#0284C7] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (requiredRole && userData?.role !== requiredRole) {
    return <Navigate to="/" replace />;
  }

  return children;
};

export default ProtectedRoute;
