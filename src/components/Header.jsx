import React, { useState, useEffect } from 'react';
import { Clock, LogOut, User, ShieldCheck } from 'lucide-react';

const ROLE_LABELS = { admin: 'Admin', cashier: 'Cashier' };
const ROLE_COLORS = {
  admin: 'bg-primary-600/10 text-primary-700',
  cashier: 'bg-secondary-500/10 text-secondary-600',
};

export default function Header({ title, currentUser, onLogout }) {
  const [time, setTime] = useState(new Date());
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <header className="bg-white border-b border-neutral-200 px-6 py-3 flex items-center justify-between sticky top-0 z-30 shadow-sm">
      {/* Title */}
      <h1 className="font-heading font-bold text-xl text-neutral-800">
        {title || 'Textile POS'}
      </h1>

      {/* Right side */}
      <div className="flex items-center gap-4">
        {/* Clock */}
        <div className="flex items-center gap-2 text-sm text-neutral-500">
          <Clock className="w-4 h-4" />
          <span>{time.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>
        </div>

        {/* User info */}
        {currentUser && (
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 px-3 py-1.5 bg-neutral-50 border border-neutral-200 rounded-lg">
              <div className="w-6 h-6 rounded-full bg-primary-600 flex items-center justify-center flex-shrink-0">
                <User className="w-3.5 h-3.5 text-white" />
              </div>
              <div className="text-xs">
                <span className="font-semibold text-neutral-700">{currentUser.full_name || currentUser.username}</span>
                <span className={`ml-2 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${ROLE_COLORS[currentUser.role] || 'bg-neutral-100 text-neutral-500'}`}>
                  {ROLE_LABELS[currentUser.role] || currentUser.role}
                </span>
              </div>
            </div>

            {/* Logout */}
            {!showLogoutConfirm ? (
              <button
                onClick={() => setShowLogoutConfirm(true)}
                className="p-2 rounded-lg text-neutral-400 hover:text-danger-500 hover:bg-red-50 transition-all"
                title="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            ) : (
              <div className="flex items-center gap-1.5 bg-red-50 border border-red-200 rounded-lg px-2 py-1">
                <span className="text-xs text-red-600 font-medium">Sign out?</span>
                <button
                  onClick={onLogout}
                  className="text-xs font-bold text-red-600 hover:text-red-700 px-1"
                >
                  Yes
                </button>
                <button
                  onClick={() => setShowLogoutConfirm(false)}
                  className="text-xs text-neutral-400 hover:text-neutral-600 px-1"
                >
                  No
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
