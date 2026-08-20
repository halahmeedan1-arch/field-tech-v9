import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Zap } from 'lucide-react';
import { initializeDB } from './db/dexie-config';
import { syncManager } from './db/sync-manager';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { ThemeProvider } from './context/ThemeContext';
import Header from './components/Layout/Header';
import BottomNav from './components/Layout/BottomNav';
import SyncStatusBar from './components/Layout/SyncStatusBar';
import MeshBackground from './components/Common/MeshBackground';
import FabSpeedDial from './components/Common/FabSpeedDial';
import LoginModal from './components/Auth/LoginModal';
import WorkOrderList from './components/WorkOrders/WorkOrderList';
import WorkOrderDetail from './components/WorkOrders/WorkOrderDetail';
import NewTicket from './components/WorkOrders/NewTicket';
import BarcodeScanner from './components/Scanner/BarcodeScanner';
import PowerMeter from './components/OpticalPower/PowerMeter';
import SignaturePad from './components/Signature/SignaturePad';
import AdminDashboard from './components/Admin/AdminDashboard';
import UserManagement from './components/Admin/UserManagement';
import CalendarView from './components/Calendar/CalendarView';
import ReportsView from './components/Admin/ReportsView';
import PerformanceView from './components/Admin/PerformanceView';
import InventoryView from './components/Admin/InventoryView';
import { isFieldTechnician } from './utils/roleHelpers';

// Route Guard (Sprint 1, item 10): بوابة على مستوى المسار لصفحات التنفيذ الميداني
// الحساسة (/scan, /power-meter, /signature/:id). هذه ليست بديلاً عن حراسة الملكية
// داخل كل مكوّن (Component Guard) أو حراسة الإجراء نفسه (Action Guard) — هي طبقة
// إضافية تمنع الدخول أصلًا لأي دور ليس فنيًا ميدانيًا، قبل حتى تحميل بيانات التذكرة.
const FieldTechnicianRoute = ({ children }) => {
  const { currentUser } = useAuth();
  const { t } = useLanguage();
  if (!isFieldTechnician(currentUser)) {
    return (
      <div className="glass-card-strong p-6 text-center">
        <p className="text-slate-300 text-sm font-semibold">{t('forbiddenSection')}</p>
      </div>
    );
  }
  return children;
};

const AppShell = () => {
  const [syncStatus, setSyncStatus] = useState({ pending: 0, failed: 0, isOnline: true });
  const [isInitialized, setIsInitialized] = useState(false);
  const { currentUser, ready } = useAuth();
  const { t } = useLanguage();

  useEffect(() => {
    const init = async () => {
      await initializeDB();
      setIsInitialized(true);
      updateSyncStatus();
    };
    init();

    const interval = setInterval(updateSyncStatus, 30000);

    window.addEventListener('online', updateSyncStatus);
    window.addEventListener('offline', updateSyncStatus);
    window.addEventListener('sync-complete', updateSyncStatus);

    return () => {
      clearInterval(interval);
      window.removeEventListener('online', updateSyncStatus);
      window.removeEventListener('offline', updateSyncStatus);
      window.removeEventListener('sync-complete', updateSyncStatus);
    };
  }, []);

  const updateSyncStatus = async () => {
    const status = await syncManager.getSyncStatus();
    setSyncStatus(status);
  };

  if (!isInitialized || !ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-950">
        <MeshBackground />
        <div className="text-center animate-pulse-soft">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-800 flex items-center justify-center shadow-glow-emerald">
            <Zap className="w-8 h-8 text-white" />
          </div>
          <p className="text-slate-300 text-lg font-medium">{t('appName')}...</p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-surface-950">
        <MeshBackground />
        <LoginModal />
      </div>
    );
  }

  const isAdmin = currentUser.role === 'admin';

  return (
    <Router>
      <div className="min-h-screen">
        <MeshBackground />
        <SyncStatusBar syncStatus={syncStatus} />
        <Header />

        <main className="pb-24 pt-16 px-4 max-w-lg md:max-w-2xl lg:max-w-4xl xl:max-w-5xl mx-auto">
          <Routes>
            <Route path="/" element={isAdmin ? <AdminDashboard /> : <WorkOrderList />} />
            <Route path="/admin/users" element={<UserManagement />} />
            <Route path="/admin/reports" element={<ReportsView />} />
            <Route path="/admin/performance" element={<PerformanceView />} />
            <Route path="/admin/inventory" element={<InventoryView />} />
            <Route path="/calendar" element={<CalendarView />} />
            <Route path="/work-orders" element={<WorkOrderList />} />
            <Route path="/work-order/:id" element={<WorkOrderDetail />} />
            <Route path="/new-ticket" element={<NewTicket />} />
            <Route path="/scan" element={<FieldTechnicianRoute><BarcodeScanner /></FieldTechnicianRoute>} />
            {/* مسح باركود من داخل تذكرة محددة — العتاد الممسوح يُضاف مباشرة لهذه
                التذكرة دون الحاجة لاختيارها من قائمة منفصلة "على الجنب". */}
            <Route path="/scan/:workOrderId" element={<FieldTechnicianRoute><BarcodeScanner /></FieldTechnicianRoute>} />
            <Route path="/power-meter" element={<FieldTechnicianRoute><PowerMeter /></FieldTechnicianRoute>} />
            <Route path="/signature/:workOrderId" element={<FieldTechnicianRoute><SignaturePad /></FieldTechnicianRoute>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>

        {!isAdmin && <FabSpeedDial />}
        <BottomNav />
      </div>
    </Router>
  );
};

function App() {
  return (
    <LanguageProvider>
      <ThemeProvider>
        <AuthProvider>
          <AppShell />
        </AuthProvider>
      </ThemeProvider>
    </LanguageProvider>
  );
}

export default App;
