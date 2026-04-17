import React, { useState, useEffect } from 'react';
import {
  TrendingUp, TrendingDown, Package, AlertTriangle, DollarSign, Eye, Layers,
  FileText, Download, Printer, ChevronDown,
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from 'recharts';
import { getReportSummary, getSalesTrend, getInventoryReport, getTopProducts, getMaterialStats, getDailyReport, getMonthlyReport } from '../utils/api';
import { formatCurrency, getMonthLabel } from '../utils/formatter';
import { downloadDailyReport, printDailyReport, downloadMonthlyReport, printMonthlyReport } from '../utils/reportPdf';

const CHART_COLORS = ['#2563EB', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899'];

export default function Dashboard() {
  const [summary, setSummary] = useState(null);
  const [salesTrend, setSalesTrend] = useState([]);
  const [inventory, setInventory] = useState(null);
  const [topProducts, setTopProducts] = useState([]);
  const [materialStats, setMaterialStats] = useState(null);
  const [loading, setLoading] = useState(true);

  // Report generation
  const todayStr = new Date().toISOString().slice(0, 10);
  const thisMonthStr = new Date().toISOString().slice(0, 7);
  const [reportDate, setReportDate] = useState(todayStr);
  const [reportMonth, setReportMonth] = useState(thisMonthStr);
  const [reportLoading, setReportLoading] = useState(false);

  const handleDailyReport = async (action) => {
    setReportLoading(true);
    try {
      const data = await getDailyReport(reportDate);
      action === 'print' ? await printDailyReport(data) : await downloadDailyReport(data);
    } catch (err) {
      console.error('Failed to generate daily report:', err);
    } finally {
      setReportLoading(false);
    }
  };

  const handleMonthlyReport = async (action) => {
    setReportLoading(true);
    try {
      const data = await getMonthlyReport(reportMonth);
      action === 'print' ? await printMonthlyReport(data) : await downloadMonthlyReport(data);
    } catch (err) {
      console.error('Failed to generate monthly report:', err);
    } finally {
      setReportLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [sum, trends, inv, top, matStats] = await Promise.all([
        getReportSummary(),
        getSalesTrend(),
        getInventoryReport(),
        getTopProducts(),
        getMaterialStats(),
      ]);
      setSummary(sum);
      setSalesTrend(trends.map((t) => ({ ...t, label: getMonthLabel(t.month) })));
      setInventory(inv);
      setTopProducts(top);
      setMaterialStats(matStats);
    } catch (err) {
      console.error('Failed to load dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin w-8 h-8 border-2 border-primary-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  const totalProducts = summary?.total_products || 0;
  const outOfStockPct = totalProducts > 0
    ? Math.round((summary?.out_of_stock_count / totalProducts) * 100)
    : 0;

  return (
    <div className="p-6 page-enter overflow-y-auto h-full">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        {/* Total Sales */}
        <div className="bg-white rounded-xl border border-neutral-200 p-5 card-hover">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-neutral-500">Total Sales</span>
            <div className="w-9 h-9 rounded-lg bg-primary-50 flex items-center justify-center">
              <DollarSign className="w-5 h-5 text-primary-600" />
            </div>
          </div>
          <p className="text-2xl font-heading font-bold text-neutral-800">
            {formatCurrency(summary?.all_time_sales || 0)}
          </p>
          <div className="flex items-center gap-1 mt-2">
            <TrendingUp className="w-3.5 h-3.5 text-secondary-500" />
            <span className="text-xs font-medium text-secondary-500">
              {summary?.today_transactions || 0} today
            </span>
          </div>
        </div>

        {/* Low Stock */}
        <div className="bg-white rounded-xl border border-neutral-200 p-5 card-hover">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-neutral-500">Low Stock Items</span>
            <div className="w-9 h-9 rounded-lg bg-warning-500/10 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-warning-500" />
            </div>
          </div>
          <p className="text-2xl font-heading font-bold text-neutral-800">
            {summary?.low_stock_count || 0}
          </p>
          <button className="flex items-center gap-1 mt-2 text-xs font-medium text-primary-600 hover:underline">
            <Eye className="w-3.5 h-3.5" />
            See Details
          </button>
        </div>

        {/* Out of Stock */}
        <div className="bg-white rounded-xl border border-neutral-200 p-5 card-hover">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-neutral-500">Out of Stock</span>
            <div className="w-9 h-9 rounded-lg bg-danger-500/10 flex items-center justify-center">
              <Package className="w-5 h-5 text-danger-500" />
            </div>
          </div>
          <p className="text-2xl font-heading font-bold text-neutral-800">
            {outOfStockPct}%
          </p>
          <p className="text-xs text-neutral-400 mt-2">
            {summary?.out_of_stock_count || 0} of {totalProducts} products
          </p>
        </div>
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        {/* Stock Overview / Inventory Value */}
        <div className="bg-white rounded-xl border border-neutral-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-heading font-bold text-base text-neutral-800">Stock Overview</h3>
            <span className="text-sm font-semibold text-secondary-500">
              {formatCurrency(summary?.inventory_value || 0)}
            </span>
          </div>
          {inventory?.inventory?.length > 0 ? (
            <div className="space-y-3">
              {inventory.inventory.map((cat, i) => {
                const maxValue = Math.max(...inventory.inventory.map((c) => c.total_value));
                const pct = maxValue > 0 ? (cat.total_value / maxValue) * 100 : 0;
                return (
                  <div key={cat.category}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-neutral-600">{cat.category}</span>
                      <span className="font-medium text-neutral-800">
                        {formatCurrency(cat.total_value)}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-neutral-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: CHART_COLORS[i % CHART_COLORS.length],
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-neutral-400 text-center py-8">No inventory data</p>
          )}
        </div>

        {/* Inventory Distribution Pie */}
        <div className="bg-white rounded-xl border border-neutral-200 p-5">
          <h3 className="font-heading font-bold text-base text-neutral-800 mb-4">
            Inventory Distribution
          </h3>
          {inventory?.inventory?.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={inventory.inventory.map((cat) => ({
                    name: cat.category,
                    value: cat.total_stock,
                  }))}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {inventory.inventory.map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => `${v} units`} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-sm text-neutral-400 text-center py-8">No inventory data</p>
          )}
        </div>
      </div>

      {/* Sales Trend */}
      <div className="bg-white rounded-xl border border-neutral-200 p-5 mb-6">
        <h3 className="font-heading font-bold text-base text-neutral-800 mb-4">
          Sales Trend
        </h3>
        {salesTrend.length > 0 ? (
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={salesTrend}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#6B7280' }} />
              <YAxis tick={{ fontSize: 12, fill: '#6B7280' }} />
              <Tooltip
                formatter={(v) => formatCurrency(v)}
                contentStyle={{
                  borderRadius: '8px',
                  border: '1px solid #E5E7EB',
                  boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
                }}
              />
              <Bar dataKey="total_sales" fill="#2563EB" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <p className="text-sm text-neutral-400 text-center py-8">
            No sales data yet. Complete a transaction to see trends.
          </p>
        )}
      </div>

      {/* Material Analytics */}
      {materialStats && (
        <div className="bg-white rounded-xl border border-neutral-200 p-5 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-heading font-bold text-base text-neutral-800 flex items-center gap-2">
              <Layers className="w-4 h-4 text-primary-600" /> Material Stock — {getMonthLabel(materialStats.month)}
            </h3>
          </div>
          {materialStats.meters_sold?.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs font-semibold text-neutral-400 uppercase tracking-wider border-b border-neutral-100">
                    <th className="pb-3">Material</th>
                    <th className="pb-3 text-right">Meters Sold</th>
                    <th className="pb-3 text-right">Revenue</th>
                    <th className="pb-3 text-right">Shop Lots</th>
                    <th className="pb-3 text-right">Shop Remaining</th>
                    <th className="pb-3 text-right">Warehouse Lots</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {materialStats.meters_sold.map(row => {
                    const shopLots = materialStats.active_lots?.filter(l => l.product_id === row.product_id && l.location === 'shop') || [];
                    const warehouseLots = materialStats.active_lots?.filter(l => l.product_id === row.product_id && l.location === 'warehouse') || [];
                    const shopRemaining = shopLots.reduce((s, l) => s + (l.total_remaining || 0), 0);
                    return (
                      <tr key={row.product_id} className="hover:bg-neutral-50">
                        <td className="py-2.5 font-medium text-neutral-800">{row.product_name}</td>
                        <td className="py-2.5 text-right text-primary-600 font-semibold">{row.meters_sold}m</td>
                        <td className="py-2.5 text-right text-secondary-500 font-medium">{formatCurrency(row.revenue)}</td>
                        <td className="py-2.5 text-right text-neutral-600">{shopLots.reduce((s, l) => s + (l.lot_count || 0), 0)}</td>
                        <td className="py-2.5 text-right">
                          <span className={`font-semibold ${shopRemaining <= 10 && shopRemaining > 0 ? 'text-amber-500' : shopRemaining <= 0 ? 'text-red-500' : 'text-neutral-700'}`}>
                            {shopRemaining}m
                          </span>
                        </td>
                        <td className="py-2.5 text-right text-neutral-500">{warehouseLots.reduce((s, l) => s + (l.lot_count || 0), 0)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-neutral-400 text-center py-8">No material lots added yet.</p>
          )}
        </div>
      )}

      {/* Top Products */}
      <div className="bg-white rounded-xl border border-neutral-200 p-5">
        <h3 className="font-heading font-bold text-base text-neutral-800 mb-4">
          Top Products
        </h3>
        {topProducts.length > 0 && topProducts[0].total_sold > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs font-semibold text-neutral-400 uppercase tracking-wider">
                  <th className="pb-3">#</th>
                  <th className="pb-3">Product</th>
                  <th className="pb-3">Category</th>
                  <th className="pb-3 text-right">Sold</th>
                  <th className="pb-3 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {topProducts.filter(p => p.total_sold > 0).map((p, i) => (
                  <tr key={i} className="hover:bg-neutral-50">
                    <td className="py-2.5 text-neutral-400">{i + 1}</td>
                    <td className="py-2.5 font-medium text-neutral-800">{p.name}</td>
                    <td className="py-2.5 text-neutral-500">{p.category}</td>
                    <td className="py-2.5 text-right text-neutral-600">{p.total_sold}</td>
                    <td className="py-2.5 text-right font-medium text-secondary-500">
                      {formatCurrency(p.total_revenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-neutral-400 text-center py-8">
            No sales yet. Complete a transaction to see top products.
          </p>
        )}
      </div>

      {/* ── Print Reports ───────────────────────────────────────────────── */}
      <div className="bg-white rounded-xl border border-neutral-200 p-5 mt-6">
        <div className="flex items-center gap-2 mb-5">
          <FileText className="w-5 h-5 text-primary-600" />
          <h3 className="font-heading font-bold text-base text-neutral-800">Print Reports</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

          {/* Daily Report */}
          <div className="border border-neutral-200 rounded-xl p-4">
            <p className="text-sm font-semibold text-neutral-700 mb-3">Daily Report</p>
            <div className="flex items-center gap-2 mb-3">
              <label className="text-xs text-neutral-500 font-medium whitespace-nowrap">Date</label>
              <input
                type="date"
                value={reportDate}
                max={todayStr}
                onChange={(e) => setReportDate(e.target.value)}
                className="flex-1 px-3 py-1.5 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => handleDailyReport('download')}
                disabled={reportLoading}
                className="flex-1 flex items-center justify-center gap-1.5 py-2 border border-neutral-200 rounded-lg text-xs font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-50 transition-all"
              >
                <Download className="w-3.5 h-3.5" /> Download
              </button>
              <button
                onClick={() => handleDailyReport('print')}
                disabled={reportLoading}
                className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-primary-600 text-white rounded-lg text-xs font-medium hover:bg-primary-700 disabled:opacity-50 transition-all"
              >
                <Printer className="w-3.5 h-3.5" /> Print
              </button>
            </div>
          </div>

          {/* Monthly Report */}
          <div className="border border-neutral-200 rounded-xl p-4">
            <p className="text-sm font-semibold text-neutral-700 mb-3">Monthly Report</p>
            <div className="flex items-center gap-2 mb-3">
              <label className="text-xs text-neutral-500 font-medium whitespace-nowrap">Month</label>
              <input
                type="month"
                value={reportMonth}
                max={thisMonthStr}
                onChange={(e) => setReportMonth(e.target.value)}
                className="flex-1 px-3 py-1.5 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => handleMonthlyReport('download')}
                disabled={reportLoading}
                className="flex-1 flex items-center justify-center gap-1.5 py-2 border border-neutral-200 rounded-lg text-xs font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-50 transition-all"
              >
                <Download className="w-3.5 h-3.5" /> Download
              </button>
              <button
                onClick={() => handleMonthlyReport('print')}
                disabled={reportLoading}
                className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-primary-600 text-white rounded-lg text-xs font-medium hover:bg-primary-700 disabled:opacity-50 transition-all"
              >
                <Printer className="w-3.5 h-3.5" /> Print
              </button>
            </div>
          </div>

        </div>
      </div>

    </div>
  );
}
