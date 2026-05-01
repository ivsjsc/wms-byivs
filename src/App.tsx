import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { LangProvider } from './contexts/LangContext';
import { Protected } from './components/Protected';
import Layout from './components/Layout';
import Login from './pages/Login';

// Lazy-load all protected routes for code splitting
const Dashboard = lazy(() => import('./pages/Dashboard'));
const HangHoa = lazy(() => import('./pages/HangHoa'));
const TonKho = lazy(() => import('./pages/TonKho'));
const NhapKho = lazy(() => import('./pages/NhapKho'));
const XuatKho = lazy(() => import('./pages/XuatKho'));
const DieuChuyen = lazy(() => import('./pages/DieuChuyen'));
const KiemKe = lazy(() => import('./pages/KiemKe'));
const DonHang = lazy(() => import('./pages/DonHang'));
const Logistic = lazy(() => import('./pages/Logistic'));
const BaoCao = lazy(() => import('./pages/BaoCao'));
const QuanTri = lazy(() => import('./pages/QuanTri'));

function PageLoader() {
  return (
    <div className="flex items-center justify-center p-12">
      <div className="text-sm text-muted-foreground">⏳ Đang tải trang...</div>
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
    <LangProvider>
    <BrowserRouter>
      <AuthProvider>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route
              path="/"
              element={
                <Protected>
                  <Layout />
                </Protected>
              }
            >
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="dashboard" element={<Dashboard />} />
              <Route path="hang-hoa" element={<HangHoa />} />
              <Route path="ton-kho" element={<TonKho />} />
              <Route path="nhap-kho" element={<NhapKho />} />
              <Route path="xuat-kho" element={<XuatKho />} />
              <Route path="dieu-chuyen" element={<DieuChuyen />} />
              <Route path="kiem-ke" element={<KiemKe />} />
              <Route path="don-hang" element={<DonHang />} />
              <Route path="logistic" element={<Logistic />} />
              <Route path="bao-cao" element={<BaoCao />} />
              <Route path="quan-tri" element={<Protected allow={['owner', 'admin']}><QuanTri /></Protected>} />

              {/* Legacy redirects */}
              <Route path="inventory" element={<Navigate to="/ton-kho" replace />} />
              <Route path="import" element={<Navigate to="/nhap-kho" replace />} />
              <Route path="export" element={<Navigate to="/xuat-kho" replace />} />
              <Route path="rbac" element={<Navigate to="/quan-tri" replace />} />
              <Route path="settings" element={<Navigate to="/quan-tri" replace />} />
              <Route path="bao-cao/nxt" element={<Navigate to="/bao-cao" replace />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
    </LangProvider>
    </ThemeProvider>
  );
}
