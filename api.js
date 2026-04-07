import React, { useState, useEffect } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { alertsAPI } from '../services/api';
import { io } from 'socket.io-client';
import toast from 'react-hot-toast';
import {
  LayoutDashboard, Package, Warehouse, ArrowLeftRight, Bell,
  ShoppingCart, Bot, BarChart3, Truck, Building2, LogOut,
  Menu, X, ChevronRight, Zap
} from 'lucide-react';

const NAV = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/inventory', icon: Warehouse, label: 'Inventory' },
  { to: '/products', icon: Package, label: 'Products' },
  { to: '/movements', icon: ArrowLeftRight, label: 'Movements' },
  { to: '/analytics', icon: BarChart3, label: 'Analytics' },
  { to: '/purchase-orders', icon: ShoppingCart, label: 'Purchase Orders' },
  { to: '/alerts', icon: Bell, label: 'Alerts', badge: true },
  { to: '/ai-assistant', icon: Bot, label: 'AI Assistant', highlight: true },
  { to: '/suppliers', icon: Truck, label: 'Suppliers' },
  { to: '/warehouses', icon: Building2, label: 'Warehouses' },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(true);
  const [alertCount, setAlertCount] = useState(0);

  useEffect(() => {
    alertsAPI.getAll({ is_read: 0 }).then(r => setAlertCount(r?.length || 0)).catch(() => {});

    const socket = io(process.env.REACT_APP_SOCKET_URL || 'http://localhost:5000');
    socket.on('new_alert', (data) => {
      toast.error(`🚨 ${data.message}`, { duration: 6000 });
      setAlertCount(c => c + 1);
    });
    socket.on('stock_updated', () => {});
    return () => socket.disconnect();
  }, []);

  const handleLogout = () => { logout(); navigate('/login'); };

  return (
    <div className="flex h-screen bg-gray-950 text-slate-100 font-['Sora',sans-serif] overflow-hidden">
      {/* Sidebar */}
      <aside className={`${open ? 'w-60' : 'w-16'} transition-all duration-300 flex-shrink-0 flex flex-col bg-gray-900 border-r border-gray-800`}>
        {/* Logo */}
        <div className="flex items-center gap-3 px-4 py-5 border-b border-gray-800">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center flex-shrink-0">
            <Zap size={16} className="text-white" />
          </div>
          {open && <span className="font-bold text-base tracking-tight text-white">WMS<span className="text-cyan-400">Pro</span></span>}
        </div>

        {/* Nav */}
        <nav className="flex-1 py-4 overflow-y-auto scrollbar-none">
          {NAV.map(({ to, icon: Icon, label, badge, highlight }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `relative flex items-center gap-3 px-4 py-2.5 mx-2 mb-0.5 rounded-lg text-sm transition-all
                 ${isActive
                   ? 'bg-cyan-500/10 text-cyan-400 font-semibold'
                   : highlight
                   ? 'text-violet-300 hover:bg-violet-500/10 hover:text-violet-200'
                   : 'text-gray-400 hover:bg-gray-800 hover:text-gray-100'}`
              }
            >
              <Icon size={17} className="flex-shrink-0" />
              {open && <span className="truncate">{label}</span>}
              {open && badge && alertCount > 0 && (
                <span className="ml-auto bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center">
                  {alertCount > 99 ? '99+' : alertCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        {/* User */}
        <div className="border-t border-gray-800 p-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-xs font-bold flex-shrink-0">
              {user?.name?.[0]?.toUpperCase()}
            </div>
            {open && (
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold truncate text-white">{user?.name}</p>
                <p className="text-[10px] text-gray-500 capitalize">{user?.role}</p>
              </div>
            )}
            <button onClick={handleLogout} className="text-gray-500 hover:text-red-400 transition-colors flex-shrink-0">
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>

      {/* Toggle */}
      <button
        onClick={() => setOpen(!open)}
        className="absolute left-0 top-1/2 -translate-y-1/2 z-50 w-5 h-10 bg-gray-800 border border-gray-700 rounded-r-md flex items-center justify-center text-gray-400 hover:text-cyan-400 transition-all"
        style={{ left: open ? '228px' : '52px' }}
      >
        {open ? <X size={12} /> : <ChevronRight size={12} />}
      </button>

      {/* Main content */}
      <main className="flex-1 overflow-auto bg-gray-950">
        <div className="p-6">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
