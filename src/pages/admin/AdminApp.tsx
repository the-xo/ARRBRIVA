import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { apiRequest } from '../../lib/api';
import type { User } from '../../types';
import AdminLoginView from './AdminLoginView';
import AdminLayout from './AdminLayout';
import AdminDashboardPage from './AdminDashboardPage';
import { AdminCategoriesView, AdminInventoryView, AdminProductsView } from './AdminCatalogPages';
import {
  AdminCouponsView,
  AdminCustomersView,
  AdminOrdersView,
  AdminPaymentsView,
} from './AdminOperationsPages';
import {
  AdminDeliveryView,
  AdminHomepageView,
  AdminSettingsView,
} from './AdminContentSettingsPages';

export default function AdminApp() {
  const [statusLoading, setStatusLoading] = useState(true);
  const [adminUser, setAdminUser] = useState<User | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [envPasscodeConfigured, setEnvPasscodeConfigured] = useState(false);

  const checkStatus = async () => {
    setStatusLoading(true);
    try {
      const res = await apiRequest<{
        authenticated: boolean;
        user: User | null;
        needsSetup: boolean;
        envPasscodeConfigured: boolean;
      }>('/api/admin/auth/status');
      setAdminUser(res.authenticated ? res.user : null);
      setNeedsSetup(res.needsSetup);
      setEnvPasscodeConfigured(res.envPasscodeConfigured);
    } catch {
      setAdminUser(null);
    } finally {
      setStatusLoading(false);
    }
  };

  useEffect(() => {
    checkStatus();
  }, []);

  if (statusLoading) {
    return (
      <div className="min-h-screen bg-[#132E21] flex items-center justify-center text-white text-sm">
        Loading ARRBRIVA Admin Console...
      </div>
    );
  }

  if (!adminUser) {
    return (
      <AdminLoginView
        needsSetup={needsSetup}
        envPasscodeConfigured={envPasscodeConfigured}
        onAuthenticated={(u) => {
          setAdminUser(u);
          setNeedsSetup(false);
        }}
      />
    );
  }

  return (
    <Routes>
      <Route
        index
        element={
          <AdminLayout adminUser={adminUser} onLogout={() => setAdminUser(null)} title="Dashboard">
            <AdminDashboardPage />
          </AdminLayout>
        }
      />
      <Route
        path="dashboard"
        element={
          <AdminLayout adminUser={adminUser} onLogout={() => setAdminUser(null)} title="Dashboard">
            <AdminDashboardPage />
          </AdminLayout>
        }
      />
      <Route
        path="products"
        element={
          <AdminLayout adminUser={adminUser} onLogout={() => setAdminUser(null)} title="Product Management">
            <AdminProductsView />
          </AdminLayout>
        }
      />
      <Route
        path="categories"
        element={
          <AdminLayout adminUser={adminUser} onLogout={() => setAdminUser(null)} title="Category Management">
            <AdminCategoriesView />
          </AdminLayout>
        }
      />
      <Route
        path="inventory"
        element={
          <AdminLayout adminUser={adminUser} onLogout={() => setAdminUser(null)} title="Inventory Management">
            <AdminInventoryView />
          </AdminLayout>
        }
      />
      <Route
        path="orders"
        element={
          <AdminLayout adminUser={adminUser} onLogout={() => setAdminUser(null)} title="Order Management">
            <AdminOrdersView />
          </AdminLayout>
        }
      />
      <Route
        path="customers"
        element={
          <AdminLayout adminUser={adminUser} onLogout={() => setAdminUser(null)} title="Customer Management">
            <AdminCustomersView />
          </AdminLayout>
        }
      />
      <Route
        path="payments"
        element={
          <AdminLayout adminUser={adminUser} onLogout={() => setAdminUser(null)} title="Payment Management">
            <AdminPaymentsView />
          </AdminLayout>
        }
      />
      <Route
        path="coupons"
        element={
          <AdminLayout adminUser={adminUser} onLogout={() => setAdminUser(null)} title="Promotions & Coupons">
            <AdminCouponsView />
          </AdminLayout>
        }
      />
      <Route
        path="homepage"
        element={
          <AdminLayout adminUser={adminUser} onLogout={() => setAdminUser(null)} title="Homepage Content">
            <AdminHomepageView />
          </AdminLayout>
        }
      />
      <Route
        path="delivery"
        element={
          <AdminLayout adminUser={adminUser} onLogout={() => setAdminUser(null)} title="Delivery Settings">
            <AdminDeliveryView />
          </AdminLayout>
        }
      />
      <Route
        path="settings"
        element={
          <AdminLayout adminUser={adminUser} onLogout={() => setAdminUser(null)} title="Store Settings">
            <AdminSettingsView />
          </AdminLayout>
        }
      />
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  );
}
