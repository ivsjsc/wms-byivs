/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Inventory from './pages/Inventory';
import NhapKho from './pages/NhapKho';
import ExportLogistics from './pages/ExportLogistics';
import Settings from './pages/Settings';
import Notifications from './pages/Notifications';
import Account from './pages/Account';
import UserManagement from './pages/UserManagement';
import NXTReport from './pages/NXTReport';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="inventory" element={<Inventory />} />
          <Route path="import" element={<NhapKho />} />
          <Route path="export" element={<ExportLogistics />} />
          <Route path="rbac" element={<UserManagement />} />
          <Route path="settings" element={<Settings />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="account" element={<Account />} />
          <Route path="cai-dat" element={<Navigate to="/settings" replace />} />
          <Route path="thong-bao" element={<Navigate to="/notifications" replace />} />
          <Route path="bao-cao/nxt" element={<NXTReport />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
