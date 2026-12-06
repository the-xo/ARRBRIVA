import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  FolderTree,
  Boxes,
  ShoppingBag,
  Users,
  CreditCard,
  TicketPercent,
  LayoutTemplate,
  Truck,
  Settings,
  LogOut,
  ExternalLink,
  Menu,
  X,
} from 'lucide-react';
import { apiRequest, setInMemoryAuthToken } from '../../lib/api';
import { useStore } from '../../context/StoreContext';
import type { User } from '../../types';
import SeoHead from '../../components/SeoHead';

const ADMIN_NAV = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/products', label: 'Products', icon: Package },
  { to: '/admin/categories', label: 'Categories', icon: FolderTree },
  { to: '/admin/inventory', label: 'Inventory', icon: Boxes },
  { to: '/admin/orders', label: 'Orders', icon: ShoppingBag },
  { to: '/admin/customers', label: 'Customers', icon: Users },
  { to: '/admin/payments', label: 'Payments', icon: CreditCard },
  { to: '/admin/coupons', label: 'Coupons', icon: TicketPercent },
  { to: '/admin/homepage', label: 'Homepage Content', icon: LayoutTemplate },
  { to: '/admin/delivery', label: 'Delivery Settings', icon: Truck },
  { to: '/admin/settings', label: 'Store Settings', icon: Settings },
];

export default function AdminLayout({
  adminUser,
  onLogout,
  title,
  children,
}: {
  adminUser: User;
  onLogout: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { setUserDirect } = useStore();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await apiRequest('/api/admin/auth/logout', { method: 'POST' }).catch(() => undefined);
    setInMemoryAuthToken(null);
    setUserDirect(null, null);
    onLogout();
    navigate('/admin');
  };

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
      isActive
        ? 'bg-[#2D6A4F] text-white'
        : 'text-[#D8E8D4] hover:bg-white/10 hover:text-white'
    }`;

  const sidebarContent = (
    <div className="flex flex-col h-full p-4">
      <div className="pb-4 border-b border-white/10 mb-4 flex items-center justify-between">
        <div className="bg-[#FAF9F5] px-2.5 py-1.5 rounded-lg inline-block">
          <img
            src="/assets/arrbriva-logo-transparent.png"
            alt="ARRBRIVA Admin"
            className="h-8 w-auto object-contain"
          />
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close admin sidebar"
          className="lg:hidden text-white p-1"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto" aria-label="Admin navigation">
        {ADMIN_NAV.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={navClass}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="pt-4 mt-4 border-t border-white/10 space-y-2">
        <Link
          to="/"
          className="flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium text-[#D8E8D4] hover:bg-white/10"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>View Storefront</span>
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium text-[#FCA5A5] hover:bg-white/10"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#FAF9F5] text-[#1F2937]">
      <SeoHead title={`${title} — ARRBRIVA Admin`} />

      {/* Desktop Dark Forest Green Sidebar */}
      <aside className="hidden lg:block w-64 bg-[#132E21] text-white shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-64 bg-[#132E21] text-white h-full z-10">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-[#E5E7EB] px-4 sm:px-8 h-16 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open admin menu"
              className="lg:hidden p-2 -ml-2 rounded-md hover:bg-[#F3F4F6]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-display text-xl font-semibold text-[#1F2937]">{title}</h1>
          </div>
          <div className="text-xs text-[#6B7280] flex items-center gap-2">
            <span className="hidden sm:inline">{adminUser.email}</span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
