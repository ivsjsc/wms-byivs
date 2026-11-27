import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { NotificationProvider } from './contexts/NotificationContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { LangProvider } from './contexts/LangContext';
import { Protected } from './components/Protected';
import Layout from './components/Layout';
import Login from './pages/Login';
import SignUp from './components/auth/SignUp';
import ForgotPassword from './components/auth/ForgotPassword';
import PWAInstall from './components/PWAInstall';
import { isNativePlatform } from './lib/platform';

// Lazy-load all protected routes for code splitting
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Products = lazy(() => import('./pages/Products'));
const Inventory = lazy(() => import('./pages/Inventory'));
const Inbound = lazy(() => import('./pages/Inbound'));
const Outbound = lazy(() => import('./pages/Outbound'));
const Receipts = lazy(() => import('./pages/Receipts'));
const Stocktake = lazy(() => import('./pages/Stocktake'));
const Orders = lazy(() => import('./pages/Orders'));
const Logistic = lazy(() => import('./pages/Logistic'));
const Reports = lazy(() => import('./pages/Reports'));
const Privacy = lazy(() => import('./pages/Privacy'));
const Debts = lazy(() => import('./pages/Debts'));
const Admin = lazy(() => import('./pages/Admin'));
const Help = lazy(() => import('./pages/Help'));
const Notifications = lazy(() => import('./pages/Notifications'));

// WMS Automation Pages
const InventoryAutomation = lazy(() => import('./pages/InventoryAutomation'));
const FinancialAutomation = lazy(() => import('./pages/FinancialAutomation'));
const PartnerManagement = lazy(() => import('./pages/PartnerManagement'));
const BinLocationMapping = lazy(() => import('./pages/BinLocationMapping'));
const ShippingIntegration = lazy(() => import('./pages/ShippingIntegration'));
const QualityControl = lazy(() => import('./pages/QualityControl'));
const ERPIntegration = lazy(() => import('./pages/ERPIntegration'));
const WorkflowDesigner = lazy(() => import('./pages/WorkflowDesigner'));
const InventoryAnalytics = lazy(() => import('./pages/InventoryAnalytics'));

// Partner Management Pages
const SuppliersPage = lazy(() => import('./components/partners/SuppliersPage'));
const CustomersPage = lazy(() => import('./components/partners/CustomersPage'));
const CarriersPage = lazy(() => import('./components/partners/CarriersPage'));
const PartnerDetail = lazy(() => import('./pages/PartnerDetail'));

// New Debt and Receipts Management Pages
const SupplierDetail = lazy(() => import('./pages/SupplierDetail'));
const CustomerDetail = lazy(() => import('./pages/CustomerDetail'));
const InboundReceipts = lazy(() => import('./pages/InboundReceipts'));
const OutboundReceipts = lazy(() => import('./pages/OutboundReceipts'));
const DebtSummary = lazy(() => import('./pages/DebtSummary'));

// P2/P3 Distribution, Consignment, Weekly Reconciliation & Multi-Channel Commercial Orders
const Stores = lazy(() => import('./pages/Stores'));
const Consignment = lazy(() => import('./pages/Consignment'));
const Reconciliation = lazy(() => import('./pages/Reconciliation'));
const CommercialOrders = lazy(() => import('./pages/CommercialOrders'));

function PageLoader() {
  return (
    <div className="flex items-center justify-center p-12">
      <div className="text-sm text-muted-foreground">⏳ Đang tải trang...</div>
    </div>
  );
}

// Service Worker Registration
function registerServiceWorker() {
  // The Android shell already ships the bundle locally; a SW there would only cache stale assets.
  if (isNativePlatform()) return;
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js')
        .then((registration) => {
          console.log('SW registered: ', registration);
          
          // Check for updates
          registration.addEventListener('updatefound', () => {
            const newWorker = registration.installing;
            if (newWorker) {
              newWorker.addEventListener('statechange', () => {
                if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                  // New version available
                  if (window.confirm('Phiên bản mới có sẵn! Tải lại để cập nhật?')) {
                    window.location.reload();
                  }
                }
              });
            }
          });
        })
        .catch((registrationError) => {
          console.log('SW registration failed: ', registrationError);
        });
    });
  }
}

export default function App() {
  useEffect(() => {
    registerServiceWorker();
  }, []);

  return (
    <ThemeProvider>
    <LangProvider>
    <BrowserRouter>
      <AuthProvider>
        <NotificationProvider>
          {!isNativePlatform() && <PWAInstall />}
          <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<SignUp />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/privacy" element={<Privacy />} />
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
              <Route path="hang-hoa" element={<Products />} />
              <Route path="ton-kho" element={<Inventory />} />
              <Route path="nhap-kho" element={<Inbound />} />
              <Route path="xuat-kho" element={<Outbound />} />
              <Route path="phieu-nhap-xuat" element={<Receipts />} />
              <Route path="kiem-ke" element={<Stocktake />} />
              <Route path="don-hang" element={<Orders />} />
              <Route path="cua-hang" element={<Stores />} />
              <Route path="ky-gui" element={<Consignment />} />
              <Route path="doi-soat-tuan" element={<Reconciliation />} />
              <Route path="don-hang-kenh" element={<CommercialOrders />} />
              <Route path="logistic" element={<Logistic />} />
              <Route path="bao-cao" element={<Reports />} />
              <Route path="cong-no" element={<Debts />} />
              <Route path="quan-tri" element={<Protected allow={['owner', 'admin']}><Admin /></Protected>} />
              <Route path="help" element={<Help />} />
              <Route path="thong-bao" element={<Notifications />} />

              {/* WMS Automation Routes */}
              <Route path="inventory-automation" element={<InventoryAutomation />} />
              <Route path="financial-automation" element={<FinancialAutomation />} />
              <Route path="partner-management" element={<PartnerManagement />} />
              <Route path="bin-location-mapping" element={<BinLocationMapping />} />
              <Route path="shipping-integration" element={<ShippingIntegration />} />
              <Route path="quality-control" element={<QualityControl />} />
              <Route path="erp-integration" element={<ERPIntegration />} />
              <Route path="workflow-designer" element={<WorkflowDesigner />} />
              <Route path="inventory-analytics" element={<InventoryAnalytics />} />

              {/* Partner Management Routes */}
              <Route path="admin/suppliers" element={<SuppliersPage />} />
              <Route path="admin/suppliers/:code" element={<SupplierDetail />} />
              <Route path="admin/customers" element={<CustomersPage />} />
              <Route path="admin/customers/:code" element={<CustomerDetail />} />
              <Route path="admin/carriers" element={<CarriersPage />} />
              <Route path="admin/carriers/:code" element={<PartnerDetail />} />

              {/* New Debt and Receipts Management Routes */}
              <Route path="suppliers/:code" element={<SupplierDetail />} />
              <Route path="customers/:code" element={<CustomerDetail />} />
              <Route path="inbound-receipts" element={<InboundReceipts />} />
              <Route path="outbound-receipts" element={<OutboundReceipts />} />
              <Route path="debt-summary" element={<DebtSummary />} />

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
        </NotificationProvider>
      </AuthProvider>
    </BrowserRouter>
    </LangProvider>
    </ThemeProvider>
  );
}