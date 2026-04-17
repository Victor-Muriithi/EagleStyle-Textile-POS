import React from 'react';
import { LayoutDashboard, ShoppingCart, ClipboardList, Package, Settings, ChevronLeft, ChevronRight, Users, UserCog, Warehouse } from 'lucide-react';

const navItems = [
  { id: 'dashboard',    label: 'Dashboard',    icon: LayoutDashboard, adminOnly: false },
  { id: 'pos',          label: 'Sales',        icon: ShoppingCart,    adminOnly: false },
  { id: 'transactions', label: 'Transactions', icon: ClipboardList,   adminOnly: false },
  { id: 'customers',    label: 'Customers',    icon: Users,           adminOnly: false },
  { id: 'inventory',    label: 'Inventory',    icon: Package,         adminOnly: false },
  { id: 'warehouse',    label: 'Warehouse',    icon: Warehouse,       adminOnly: true  },
  { id: 'hr',           label: 'HR',           icon: UserCog,         adminOnly: true  },
  { id: 'settings',     label: 'Settings',     icon: Settings,        adminOnly: false },
];

export default function Sidebar({ activeView, onNavigate, collapsed, onToggle, currentUser }) {
  const isAdmin = currentUser?.role === 'admin';

  const visibleItems = navItems.filter(item => !item.adminOnly || isAdmin);

  return (
    <aside
      className={`bg-white border-r border-neutral-200 flex flex-col h-full transition-all duration-300 ${
        collapsed ? 'w-[70px]' : 'w-[220px]'
      }`}
    >
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 py-5 border-b border-neutral-200">
        <div className="w-9 h-9 rounded-xl bg-primary-600 flex items-center justify-center flex-shrink-0">
          <Package className="w-5 h-5 text-white" />
        </div>
        {!collapsed && (
          <span className="font-heading font-bold text-base text-neutral-800 whitespace-nowrap">
            Textile POS
          </span>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-4 px-2 space-y-0.5" aria-label="Main navigation">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                isActive
                  ? 'bg-primary-600 text-white shadow-btn-primary'
                  : 'text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800'
              }`}
              aria-label={item.label}
              title={collapsed ? item.label : undefined}
            >
              <Icon className="flex-shrink-0 w-[18px] h-[18px]" />
              {!collapsed && <span>{item.label}</span>}
            </button>
          );
        })}
      </nav>

      {/* Collapse toggle */}
      <div className="px-2 py-4 border-t border-neutral-200">
        <button
          onClick={onToggle}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600 transition-all"
          aria-label="Toggle sidebar"
        >
          {collapsed
            ? <ChevronRight className="w-[18px] h-[18px] flex-shrink-0" />
            : <><ChevronLeft className="w-[18px] h-[18px] flex-shrink-0" /><span>Collapse</span></>
          }
        </button>
      </div>
    </aside>
  );
}
