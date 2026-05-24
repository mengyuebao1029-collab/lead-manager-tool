import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { AuthProvider, useAuth } from './context/AuthContext';
import ActivitiesPage from './pages/ActivitiesPage';
import Dashboard from './pages/Dashboard';
import IndustryIntelPage from './pages/IndustryIntelPage';
import LeadDetail from './pages/LeadDetail';
import ListView from './pages/ListView';
import SalesHubPage from './pages/SalesHubPage';

function AppRoutes() {
  const { loading } = useAuth();
  if (loading) return <div className="loading full">系统加载中...</div>;
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="leads" element={<ListView />} />
        <Route path="leads/:id" element={<LeadDetail />} />
        <Route path="activities" element={<ActivitiesPage />} />
        <Route path="sales-hub" element={<SalesHubPage />} />
        <Route path="intel" element={<IndustryIntelPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
