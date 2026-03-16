import React, { useState } from 'react';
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

const viewTitles = {
  dashboard: 'Reports & Analytics',
  pos: 'Point of Sale',
  transactions: 'Transaction History',
  customers: 'Customers',
  inventory: 'Inventory Management',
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
  const [activeView, setActiveView] = useState('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const handleLogin = (user) => {
    setCurrentUser(user);
  };

  const handleLogout = () => {
    localStorage.removeItem('pos_user');
    setCurrentUser(null);
    setActiveView('dashboard');
  };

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
