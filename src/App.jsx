import React, { useState, useEffect, useRef, useCallback } from 'react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import Dashboard from './components/Dashboard';
import POSView from './components/POSView';
import TransactionHistory from './components/TransactionHistory';
import InventoryView from './components/InventoryView';
import SettingsView from './components/SettingsView';
import LoginView from './components/LoginView';
import CustomersView from './components/CustomersView';
import HRView from './components/HRView';
import WarehouseView from './components/WarehouseView';

import api from './utils/api';

const INACTIVITY_MS = 30 * 60 * 1000; // 30 minutes

const viewTitles = {
  dashboard: 'Reports & Analytics',
  pos: 'Point of Sale',
  transactions: 'Transaction History',
  customers: 'Customers',
  inventory: 'Inventory Management',
  warehouse: 'Warehouse Management',
  hr: 'HR — Employee Management',
  settings: 'Settings',
};

function getStoredUser() {
  try {
    const raw = localStorage.getItem('pos_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [currentUser, setCurrentUser] = useState(getStoredUser);
  const [activeView, setActiveView]   = useState('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [serverReady, setServerReady] = useState(false);
  const inactivityTimer = useRef(null);

  // Poll backend health until ready — shows loading overlay instead of blank/error screen
  useEffect(() => {
    let cancelled = false;
    const poll = async () => {
      while (!cancelled) {
        try {
          await api.get('/health');
          if (!cancelled) setServerReady(true);
          return;
        } catch {
          await new Promise(r => setTimeout(r, 300));
        }
      }
    };
    poll();
    return () => { cancelled = true; };
  }, []);

  const handleLogout = useCallback(() => {
    localStorage.removeItem('pos_user');
    setCurrentUser(null);
    setActiveView('dashboard');
  }, []);

  const resetTimer = useCallback(() => {
    if (inactivityTimer.current) clearTimeout(inactivityTimer.current);
    inactivityTimer.current = setTimeout(handleLogout, INACTIVITY_MS);
  }, [handleLogout]);

  // Attach inactivity listeners when logged in
  useEffect(() => {
    if (!currentUser) return;

    const events = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'click'];
    events.forEach(e => window.addEventListener(e, resetTimer, { passive: true }));
    resetTimer(); // start timer immediately on login

    return () => {
      events.forEach(e => window.removeEventListener(e, resetTimer));
      if (inactivityTimer.current) clearTimeout(inactivityTimer.current);
    };
  }, [currentUser, resetTimer]);

  const handleLogin = (user) => {
    setCurrentUser(user);
  };

  if (!serverReady) {
    return (
      <div className="flex h-screen items-center justify-center bg-neutral-900 flex-col gap-4">
        <div className="w-10 h-10 border-4 border-primary-600 border-t-transparent rounded-full animate-spin" />
        <p className="text-neutral-400 text-sm font-medium tracking-wide">Starting up…</p>
      </div>
    );
  }

  if (!currentUser) {
    return <LoginView onLogin={handleLogin} />;
  }

  const renderView = () => {
    switch (activeView) {
      case 'dashboard':    return <Dashboard />;
      case 'pos':          return <POSView currentUser={currentUser} />;
      case 'transactions': return <TransactionHistory />;
      case 'customers':    return <CustomersView currentUser={currentUser} />;
      case 'inventory':    return <InventoryView currentUser={currentUser} />;
      case 'warehouse':    return (currentUser?.role === 'admin' || currentUser?.role === 'manager') ? <WarehouseView currentUser={currentUser} /> : <Dashboard />;
      case 'hr':           return currentUser?.role === 'admin' ? <HRView currentUser={currentUser} /> : <Dashboard />;
      case 'settings':     return <SettingsView currentUser={currentUser} onLogout={handleLogout} />;
      default:             return <Dashboard />;
    }
  };

  return (
    <div className="flex h-screen overflow-hidden bg-neutral-100">
      <Sidebar
        activeView={activeView}
        onNavigate={setActiveView}
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
        currentUser={currentUser}
      />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header
          title={viewTitles[activeView]}
          currentUser={currentUser}
          onLogout={handleLogout}
        />
        <main className="flex-1 overflow-hidden">
          {renderView()}
        </main>
      </div>
    </div>
  );
}
