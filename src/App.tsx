import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { Protected } from './components/Protected';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import HangHoa from './pages/HangHoa';
import TonKho from './pages/TonKho';
import NhapKho from './pages/NhapKho';
import XuatKho from './pages/XuatKho';
import DieuChuyen from './pages/DieuChuyen';
import KiemKe from './pages/KiemKe';
import DonHang from './pages/DonHang';
import Logistic from './pages/Logistic';
import BaoCao from './pages/BaoCao';
import QuanTri from './pages/QuanTri';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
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
      </AuthProvider>
    </BrowserRouter>
  );
}
