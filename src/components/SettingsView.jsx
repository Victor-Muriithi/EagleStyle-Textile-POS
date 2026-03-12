import React, { useState } from 'react';
import {
  Building2, Percent, Database, Save, CheckCircle, Download,
  RotateCcw, AlertTriangle, Printer,
} from 'lucide-react';

const DEFAULT_SETTINGS = {
  businessName: 'Eagle Style Textile',
  businessAddress: '',
  businessPhone: '',
  businessEmail: '',
  taxRate: '16',
  currency: 'Ksh',
  receiptFooter: 'Thank you for your purchase!',
};

function loadSettings() {
  try {
    const stored = localStorage.getItem('pos_settings');
    return stored ? { ...DEFAULT_SETTINGS, ...JSON.parse(stored) } : { ...DEFAULT_SETTINGS };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export default function SettingsView() {
  const [settings, setSettings] = useState(loadSettings);
  const [saved, setSaved] = useState(false);
  const [activeSection, setActiveSection] = useState('business');

  const handleChange = (key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
  };

  const handleSave = () => {
    localStorage.setItem('pos_settings', JSON.stringify(settings));
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const handleReset = () => {
    if (window.confirm('Reset all settings to defaults?')) {
      localStorage.removeItem('pos_settings');
      setSettings({ ...DEFAULT_SETTINGS });
      setSaved(false);
    }
  };

  const handleExportDB = async () => {
    try {
      const res = await fetch('/api/products');
      const products = await res.json();
      const txnRes = await fetch('/api/transactions');
      const transactions = await txnRes.json();
      const backup = JSON.stringify({ products, transactions, exportedAt: new Date().toISOString() }, null, 2);
      const blob = new Blob([backup], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `textile-pos-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert('Export failed: ' + err.message);
    }
  };

  const sections = [
    { id: 'business', label: 'Business Info', icon: Building2 },
    { id: 'tax', label: 'Tax & Currency', icon: Percent },
    { id: 'receipt', label: 'Receipt', icon: Printer },
    { id: 'data', label: 'Data & Backup', icon: Database },
  ];

  return (
    <div className="h-full flex overflow-hidden">
      {/* Sidebar nav */}
      <div className="w-52 flex-shrink-0 bg-white border-r border-neutral-200 py-4">
        {sections.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveSection(id)}
            className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium transition-all ${
              activeSection === id
                ? 'bg-primary-50 text-primary-600 border-r-2 border-primary-600'
                : 'text-neutral-500 hover:bg-neutral-50 hover:text-neutral-700'
            }`}
          >
            <Icon className="w-4 h-4 flex-shrink-0" />
            {label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto p-6">
        <div className="max-w-lg">
          {activeSection === 'business' && (
            <Section title="Business Information" description="Details shown on receipts and reports.">
              <Field label="Business Name">
                <input
                  type="text"
                  value={settings.businessName}
                  onChange={(e) => handleChange('businessName', e.target.value)}
                  className="input-field"
                />
              </Field>
              <Field label="Address">
                <textarea
                  rows={2}
                  value={settings.businessAddress}
                  onChange={(e) => handleChange('businessAddress', e.target.value)}
                  className="input-field resize-none"
                  placeholder="Optional"
                />
              </Field>
              <Field label="Phone Number">
                <input
                  type="text"
                  value={settings.businessPhone}
                  onChange={(e) => handleChange('businessPhone', e.target.value)}
                  className="input-field"
                  placeholder="Optional"
                />
              </Field>
              <Field label="Email">
                <input
                  type="email"
                  value={settings.businessEmail}
                  onChange={(e) => handleChange('businessEmail', e.target.value)}
                  className="input-field"
                  placeholder="Optional"
                />
              </Field>
            </Section>
          )}

          {activeSection === 'tax' && (
            <Section title="Tax & Currency" description="Configure tax rate applied to all sales.">
              <Field label="Tax Rate (%)">
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    value={settings.taxRate}
                    onChange={(e) => handleChange('taxRate', e.target.value)}
                    className="input-field w-28"
                  />
                  <span className="text-sm text-neutral-500">% applied to all transactions</span>
                </div>
              </Field>
              <Field label="Currency Symbol">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={settings.currency}
                    onChange={(e) => handleChange('currency', e.target.value)}
                    className="input-field w-20 text-center text-lg"
                    maxLength={3}
                  />
                  <span className="text-sm text-neutral-500">shown before amounts</span>
                </div>
              </Field>
              <div className="mt-4 p-3 bg-primary-50 rounded-lg border border-primary-100">
                <p className="text-xs text-primary-700">
                  Current rate: <span className="font-bold">{settings.taxRate}%</span> —
                  A Ksh 1,000 sale would include Ksh {(1000 * Number(settings.taxRate) / 100).toFixed(2)} tax.
                </p>
              </div>
            </Section>
          )}

          {activeSection === 'receipt' && (
            <Section title="Receipt Settings" description="Customize how receipts are printed.">
              <Field label="Footer Message">
                <textarea
                  rows={3}
                  value={settings.receiptFooter}
                  onChange={(e) => handleChange('receiptFooter', e.target.value)}
                  className="input-field resize-none"
                  placeholder="Thank you for your purchase!"
                />
              </Field>
              <div className="mt-2 p-3 bg-neutral-50 border border-neutral-200 rounded-lg text-xs text-neutral-500">
                This message appears at the bottom of every printed/downloaded receipt.
              </div>
            </Section>
          )}

          {activeSection === 'data' && (
            <Section title="Data & Backup" description="Export your data or reset the application.">
              <div className="space-y-3">
                <div className="flex items-start gap-3 p-4 rounded-xl border border-neutral-200 bg-neutral-50">
                  <Download className="w-5 h-5 text-primary-600 mt-0.5 flex-shrink-0" />
                  <div className="flex-1">
                    <p className="font-medium text-neutral-800 text-sm">Export Data</p>
                    <p className="text-xs text-neutral-500 mt-0.5 mb-3">
                      Download all products and transactions as a JSON backup file.
                    </p>
                    <button
                      onClick={handleExportDB}
                      className="px-4 py-2 bg-primary-600 text-white text-xs font-semibold rounded-lg hover:bg-primary-700 transition-all shadow-btn-primary"
                    >
                      Export Backup
                    </button>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-4 rounded-xl border border-danger-200 bg-danger-500/5">
                  <AlertTriangle className="w-5 h-5 text-danger-500 mt-0.5 flex-shrink-0" />
                  <div className="flex-1">
                    <p className="font-medium text-neutral-800 text-sm">Reset Settings</p>
                    <p className="text-xs text-neutral-500 mt-0.5 mb-3">
                      Restore all settings to their default values. Product data is not affected.
                    </p>
                    <button
                      onClick={handleReset}
                      className="px-4 py-2 bg-danger-500 text-white text-xs font-semibold rounded-lg hover:bg-danger-600 transition-all"
                    >
                      Reset to Defaults
                    </button>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-4 rounded-xl border border-neutral-200 bg-neutral-50">
                  <Database className="w-5 h-5 text-neutral-500 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="font-medium text-neutral-800 text-sm">Database Location</p>
                    <p className="text-xs text-neutral-500 mt-0.5 font-mono">./database.db</p>
                    <p className="text-xs text-neutral-400 mt-1">SQLite database — back up this file to preserve all data.</p>
                  </div>
                </div>
              </div>
            </Section>
          )}

          {/* Save button */}
          {activeSection !== 'data' && (
            <div className="mt-6 flex items-center gap-3">
              <button
                onClick={handleSave}
                className="flex items-center gap-2 px-5 py-2.5 bg-primary-600 text-white font-semibold rounded-xl hover:bg-primary-700 transition-all shadow-btn-primary text-sm"
              >
                <Save className="w-4 h-4" />
                Save Changes
              </button>
              {saved && (
                <span className="flex items-center gap-1.5 text-sm text-secondary-500">
                  <CheckCircle className="w-4 h-4" />
                  Saved!
                </span>
              )}
              <button
                onClick={handleReset}
                className="flex items-center gap-1.5 px-3 py-2.5 text-sm text-neutral-500 hover:text-neutral-700 transition-all"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Section({ title, description, children }) {
  return (
    <div>
      <div className="mb-5">
        <h2 className="font-heading font-bold text-neutral-800 text-base">{title}</h2>
        <p className="text-sm text-neutral-500 mt-0.5">{description}</p>
      </div>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <label className="text-xs font-semibold text-neutral-600 mb-1.5 block">{label}</label>
      {children}
    </div>
  );
}
