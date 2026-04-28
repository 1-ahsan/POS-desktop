import { useState, useEffect } from 'react';
import { TrendingUp, TrendingDown, Minus, ArrowUpRight, ArrowDownRight, DollarSign, Clock, Package, ShoppingCart, Users, CreditCard } from 'lucide-react';
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Tooltip, Legend, Filler } from 'chart.js';
import { Line } from 'react-chartjs-2';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { useNavigate } from 'react-router-dom';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Tooltip, Legend, Filler);

export default function DashboardPage() {
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    totalSales: 0,
    totalPurchases: 0,
    totalDues: 0,
    stockValue: 0,
    lowStockCount: 0,
    todaySales: 0,
    todayPurchases: 0,
    pendingDues: 0
  });
  const [salesTrend, setSalesTrend] = useState([]);
  const [purchasesTrend, setPurchasesTrend] = useState([]);
  const [recentSales, setRecentSales] = useState([]);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      console.log('📊 Loading dashboard data...');

      const today = new Date().toISOString().split('T')[0];

      // Stock value and low stock count
      let stockValue = 0;
      let lowStockCount = 0;
      
      try {
        const stockResult = await window.electronAPI.dbGet('SELECT COALESCE(SUM(stock * sellingPrice), 0) as total FROM products WHERE isDeleted = 0', []);
        stockValue = stockResult?.total || 0;
      } catch (err) {
        console.warn('Could not calculate stock value:', err);
      }

      try {
        const lowStockResult = await window.electronAPI.dbGet('SELECT COUNT(*) as count FROM products WHERE isDeleted = 0 AND stock < lowStockThreshold', []);
        lowStockCount = lowStockResult?.count || 0;
      } catch (err) {
        console.warn('Could not calculate low stock count:', err);
      }

      // Total sales, purchases, and dues
      const [salesResult, purchasesResult, duesResult] = await Promise.all([
        window.electronAPI.dbGet('SELECT COALESCE(SUM(totalAmount), 0) as total FROM sales WHERE isDeleted = 0', []),
        window.electronAPI.dbGet('SELECT COALESCE(SUM(totalAmount), 0) as total FROM purchases WHERE isDeleted = 0', []),
        window.electronAPI.dbGet('SELECT COALESCE(SUM(dueAmount), 0) as total FROM dues WHERE isDeleted = 0 AND dueAmount > 0', [])
      ]);

      // Today's sales and purchases
      const [todaySalesResult, todayPurchasesResult] = await Promise.all([
        window.electronAPI.dbGet('SELECT COALESCE(SUM(totalAmount), 0) as total FROM sales WHERE isDeleted = 0 AND DATE(saleDate) = ?', [today]),
        window.electronAPI.dbGet('SELECT COALESCE(SUM(totalAmount), 0) as total FROM purchases WHERE isDeleted = 0 AND DATE(purchaseDate) = ?', [today])
      ]);

      // Sales trend (last 7 days)
      const salesTrendData = await window.electronAPI.dbAll(`
        SELECT DATE(saleDate) as date, COALESCE(SUM(totalAmount), 0) as total
        FROM sales
        WHERE isDeleted = 0 AND DATE(saleDate) >= DATE('now', '-7 days')
        GROUP BY DATE(saleDate)
        ORDER BY DATE(saleDate)
      `, []);

      // Purchases trend (last 7 days)
      const purchasesTrendData = await window.electronAPI.dbAll(`
        SELECT DATE(purchaseDate) as date, COALESCE(SUM(totalAmount), 0) as total
        FROM purchases
        WHERE isDeleted = 0 AND DATE(purchaseDate) >= DATE('now', '-7 days')
        GROUP BY DATE(purchaseDate)
        ORDER BY DATE(purchaseDate)
      `, []);

      // Recent sales
      const recentSalesData = await window.electronAPI.dbAll(`
        SELECT s.referenceNumber, s.totalAmount, s.saleDate, c.name as customerName, c.type as customerType
        FROM sales s
        LEFT JOIN customers c ON s.customerId = c.id
        WHERE s.isDeleted = 0
        ORDER BY s.createdAt DESC
        LIMIT 5
      `, []);

      setStats({
        totalSales: (salesResult && salesResult.total !== null && salesResult.total !== undefined) ? salesResult.total : 0,
        totalPurchases: (purchasesResult && purchasesResult.total !== null && purchasesResult.total !== undefined) ? purchasesResult.total : 0,
        totalDues: (duesResult && duesResult.total !== null && duesResult.total !== undefined) ? duesResult.total : 0,
        stockValue: stockValue,
        lowStockCount: lowStockCount,
        todaySales: (todaySalesResult && todaySalesResult.total !== null && todaySalesResult.total !== undefined) ? todaySalesResult.total : 0,
        todayPurchases: (todayPurchasesResult && todayPurchasesResult.total !== null && todayPurchasesResult.total !== undefined) ? todayPurchasesResult.total : 0,
        pendingDues: (duesResult && duesResult.total !== null && duesResult.total !== undefined) ? duesResult.total : 0
      });

      setSalesTrend(Array.isArray(salesTrendData) ? salesTrendData : []);
      setPurchasesTrend(Array.isArray(purchasesTrendData) ? purchasesTrendData : []);
      setRecentSales(Array.isArray(recentSalesData) ? recentSalesData : []);

      console.log('✅ Dashboard data loaded successfully');

    } catch (error) {
      console.error('❌ Error loading dashboard data:', error);
    }
  };

  // Calculate trends
  const todayVsYesterday = salesTrend.length >= 2 
    ? ((salesTrend[salesTrend.length - 1]?.total || 0) - (salesTrend[salesTrend.length - 2]?.total || 0))
    : 0;
  const todayTrendPercent = salesTrend.length >= 2 && (salesTrend[salesTrend.length - 2]?.total || 0) > 0
    ? ((todayVsYesterday / (salesTrend[salesTrend.length - 2]?.total || 1)) * 100).toFixed(1)
    : 0;

  // Modern minimal chart config
  const createChartData = (data, color = '#a1a1aa') => ({
    labels: Array.isArray(data) ? data.map(d => formatDate(d.date)) : [],
    datasets: [{
      label: 'Amount',
      data: Array.isArray(data) ? data.map(d => d.total) : [],
      borderColor: color,
      backgroundColor: `${color}20`,
      borderWidth: 3,
      tension: 0.4,
      fill: true,
      pointRadius: 6,
      pointHoverRadius: 8,
      pointBackgroundColor: color,
      pointBorderColor: '#fff',
      pointBorderWidth: 2
    }]
  });

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: {
      intersect: false,
      mode: 'index'
    },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        padding: 12,
        titleColor: '#fff',
        bodyColor: '#fff',
        borderColor: 'rgba(255, 255, 255, 0.1)',
        borderWidth: 1,
        displayColors: false,
        callbacks: {
          label: (context) => formatCurrency(context.parsed.y)
        }
      }
    },
    scales: {
      x: {
        display: false,
        grid: { display: false }
      },
      y: {
        display: false,
        grid: { display: false }
      }
    }
  };

  const StatCard = ({ label, value, trend, chart, onClick, icon: Icon }) => (
    <div 
      onClick={onClick}
      className={`group relative overflow-hidden bg-[#fefefe] dark:bg-[#111113] border border-[#d4d4d6] dark:border-[#27272a] rounded-2xl p-5 sm:p-6 shadow-md transition-all duration-300 hover:shadow-xl hover:border-[#c0c0c2] dark:hover:border-[#3f3f46] ${onClick ? 'cursor-pointer' : ''}`}
    >
      <div className="relative z-10">
        {/* Header with icon */}
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex-1">
            <p className="text-xs sm:text-sm font-medium text-[#8e8e93] dark:text-[#71717a] uppercase tracking-wider mb-1">
              {label}
            </p>
            {trend !== undefined && trend !== 0 && (
              <div className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-[#f0f0f1] dark:bg-[#27272a] text-[#636366] dark:text-[#a1a1aa]`}>
                {trend > 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                {Math.abs(trend)}%
              </div>
            )}
          </div>
          {Icon && (
            <div className="p-2.5 sm:p-3 bg-[#f0f0f1] dark:bg-[#27272a] rounded-xl flex-shrink-0">
              <Icon className="w-5 h-5 sm:w-6 sm:h-6 text-[#8e8e93] dark:text-[#71717a]" />
            </div>
          )}
        </div>
        
        {/* Value */}
        <div className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[#3a3a3c] dark:text-[#fafafa] break-words leading-tight">
          {value}
        </div>
        
        {/* Mini chart */}
        {chart && (
          <div className="h-12 sm:h-16 mt-4 -mb-2">
            <Line data={chart} options={chartOptions} />
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-transparent sm:text-3xl bg-gradient-to-r from-gray-900 to-gray-600 dark:from-white dark:to-gray-300 bg-clip-text">
            Overview
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-[#71717a]">
            Real-time business metrics
          </p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 bg-white dark:bg-[#111113] border border-[#e8e8ea] dark:border-[#27272a] rounded-full">
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-xs font-medium text-[#636366] dark:text-[#a1a1aa]">Live</span>
        </div>
      </div>

      {/* Main Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 sm:gap-6">
        <StatCard 
          label="Today's Sales"
          value={formatCurrency(stats.todaySales)}
          trend={parseFloat(todayTrendPercent)}
          chart={createChartData(salesTrend, '#a1a1aa')}
          onClick={() => navigate('/sales')}
          icon={ShoppingCart}
        />
        
        <StatCard 
          label="Pending Dues"
          value={formatCurrency(stats.pendingDues)}
          onClick={() => navigate('/sale-dues')}
          icon={Clock}
        />
        
        <StatCard 
          label="Stock Value"
          value={formatCurrency(stats.stockValue)}
          onClick={() => navigate('/products')}
          icon={Package}
        />
      </div>

      {/* Alert Banner */}
      {stats.lowStockCount > 0 && (
        <div className="relative p-4 overflow-hidden border bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-900/10 dark:to-orange-900/10 border-amber-200/50 dark:border-amber-700/50 rounded-2xl sm:p-6">
          <div className="flex items-start gap-4">
            <div className="flex items-center justify-center flex-shrink-0 w-10 h-10 bg-amber-100 dark:bg-amber-900/30 rounded-xl">
              <TrendingDown className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="mb-1 text-sm font-semibold text-amber-900 dark:text-amber-100">Low Stock Alert</h3>
              <p className="text-sm text-amber-700 dark:text-amber-300">
                {stats.lowStockCount} {stats.lowStockCount === 1 ? 'product is' : 'products are'} running low on stock
              </p>
            </div>
            <button 
              onClick={() => navigate('/products')}
              className="flex-shrink-0 px-4 py-2 text-sm font-medium text-white transition-colors rounded-lg bg-amber-600 hover:bg-amber-700 dark:bg-amber-500 dark:hover:bg-amber-600"
            >
              View Products
            </button>
          </div>
        </div>
      )}



      {/* Sales & Purchase Trends */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
        {/* Sales Trend */}
        <div className="p-5 sm:p-6 bg-[#fefefe] dark:bg-[#111113] border border-[#d4d4d6] dark:border-[#27272a] rounded-2xl shadow-md">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-lg font-semibold text-[#3a3a3c] dark:text-[#fafafa]">Sales Trend</h3>
              <p className="mt-1 text-sm text-gray-500 dark:text-[#71717a]">Last 7 days</p>
            </div>
            <div className="px-3 py-1.5 bg-[#f0f0f1] dark:bg-[#27272a] rounded-lg">
              <span className="text-sm font-semibold text-[#636366] dark:text-[#a1a1aa]">{salesTrend.length} days</span>
            </div>
          </div>
          <div className="h-64">
            {salesTrend && salesTrend.length > 0 ? (
              <Line data={createChartData(salesTrend, '#a1a1aa')} options={{
                responsive: true,
                maintainAspectRatio: false,
                interaction: { intersect: false, mode: 'index' },
                plugins: {
                  legend: { display: false },
                  tooltip: {
                    backgroundColor: 'rgba(0, 0, 0, 0.8)',
                    padding: 12,
                    displayColors: false,
                    callbacks: { label: (ctx) => formatCurrency(ctx.parsed.y) }
                  }
                },
                scales: {
                  x: {
                    display: true,
                    grid: { display: false },
                    ticks: { color: '#9ca3af', font: { size: 11 } }
                  },
                  y: {
                    display: true,
                    beginAtZero: true,
                    grid: { color: 'rgba(156, 163, 175, 0.15)' },
                    ticks: { 
                      color: '#9ca3af', 
                      font: { size: 11 },
                      callback: (value) => formatCurrency(value)
                    }
                  }
                }
              }} />
            ) : (
              <div className="flex items-center justify-center h-full">
                <p className="text-sm text-gray-400 dark:text-gray-500">No sales data available</p>
              </div>
            )}
          </div>
        </div>

        {/* Purchase Trend */}
        <div className="p-5 sm:p-6 bg-[#fefefe] dark:bg-[#111113] border border-[#d4d4d6] dark:border-[#27272a] rounded-2xl shadow-md">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-lg font-semibold text-[#3a3a3c] dark:text-[#fafafa]">Purchase Trend</h3>
              <p className="mt-1 text-sm text-gray-500 dark:text-[#71717a]">Last 7 days</p>
            </div>
            <div className="px-3 py-1.5 bg-[#f0f0f1] dark:bg-[#27272a] rounded-lg">
              <span className="text-sm font-semibold text-[#636366] dark:text-[#a1a1aa]">{purchasesTrend.length} days</span>
            </div>
          </div>
          <div className="h-64">
            {purchasesTrend && purchasesTrend.length > 0 ? (
              <Line data={createChartData(purchasesTrend, '#71717a')} options={{
                responsive: true,
                maintainAspectRatio: false,
                interaction: { intersect: false, mode: 'index' },
                plugins: {
                  legend: { display: false },
                  tooltip: {
                    backgroundColor: 'rgba(0, 0, 0, 0.8)',
                    padding: 12,
                    displayColors: false,
                    callbacks: { label: (ctx) => formatCurrency(ctx.parsed.y) }
                  }
                },
                scales: {
                  x: {
                    display: true,
                    grid: { display: false },
                    ticks: { color: '#9ca3af', font: { size: 11 } }
                  },
                  y: {
                    display: true,
                    beginAtZero: true,
                    grid: { color: 'rgba(156, 163, 175, 0.15)' },
                    ticks: { 
                      color: '#9ca3af', 
                      font: { size: 11 },
                      callback: (value) => formatCurrency(value)
                    }
                  }
                }
              }} />
            ) : (
              <div className="flex items-center justify-center h-full">
                <p className="text-sm text-gray-400 dark:text-gray-500">No purchase data available</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="p-5 sm:p-6 bg-[#fefefe] dark:bg-[#111113] border border-[#d4d4d6] dark:border-[#27272a] rounded-2xl shadow-md">
        <h3 className="mb-5 text-base sm:text-lg font-semibold text-[#3a3a3c] dark:text-[#fafafa]">Recent Activity</h3>
        {recentSales.length > 0 ? (
          <div className="space-y-3">
            {recentSales.map((sale, index) => (
              <div 
                key={index}
                onClick={() => navigate('/sales')}
                className="flex items-center justify-between p-4 transition-all duration-200 cursor-pointer group hover:bg-gray-50 dark:hover:bg-[#1f1f23] rounded-xl"
              >
                <div className="flex items-center flex-1 min-w-0 gap-4">
                  <div className="flex-shrink-0">
                    <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-[#f0f0f1] dark:bg-[#27272a]">
                      <span className="text-xs font-bold text-[#636366] dark:text-[#a1a1aa]">
                        {index + 1}
                      </span>
                    </div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[#3a3a3c] truncate dark:text-[#fafafa]">
                      {sale.customerName}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      <span className="text-xs text-gray-500 dark:text-[#71717a]">
                        {formatDate(sale.saleDate)}
                      </span>
                      <span className="text-xs text-[#71717a]">•</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${
                        sale.customerType === 'WalkIn' 
                          ? 'bg-[#f0f0f1] dark:bg-[#27272a] text-[#636366] dark:text-[#a1a1aa]' 
                          : 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                      }`}>
                        {sale.customerType === 'WalkIn' ? 'Walk-In' : 'Customer'}
                      </span>
                    </div>
                  </div>
                  <div className="flex-shrink-0 text-right">
                    <p className="text-sm font-semibold text-[#3a3a3c] dark:text-[#fafafa]">
                      {formatCurrency(sale.totalAmount)}
                    </p>
                  </div>
                  <ArrowUpRight className="flex-shrink-0 w-4 h-4 text-[#aeaeb2] transition-colors group-hover:text-[#636366] dark:text-[#71717a] dark:group-hover:text-[#fafafa]" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-12 text-center">
            <p className="text-[#71717a]">No recent activity</p>
          </div>
        )}
      </div>

      {/* Quick Actions */}
      <div className="p-5 sm:p-6 bg-[#fefefe] dark:bg-[#111113] border border-[#d4d4d6] dark:border-[#27272a] rounded-2xl shadow-md">
        <h3 className="mb-5 text-base sm:text-lg font-semibold text-[#3a3a3c] dark:text-[#fafafa]">Quick Actions</h3>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-4">
          <button 
            onClick={() => navigate('/sales')}
            className="relative p-4 sm:p-6 overflow-hidden transition-all duration-300 border group bg-[#f7f7f8] dark:bg-[#18181b] border-[#e8e8ea] dark:border-[#27272a] rounded-xl shadow-sm hover:shadow-lg hover:border-[#d4d4d6] dark:hover:border-[#3f3f46]"
          >
            <div className="relative z-10">
              <div className="flex items-center justify-center w-10 h-10 sm:w-12 sm:h-12 mb-3 transition-transform bg-[#e8e8ea] dark:bg-[#27272a] rounded-xl group-hover:scale-110">
                <ShoppingCart className="w-5 h-5 sm:w-6 sm:h-6 text-[#636366] dark:text-[#a1a1aa]" />
              </div>
              <p className="text-xs sm:text-sm font-medium text-[#3a3a3c] dark:text-[#fafafa]">New Sale</p>
            </div>
          </button>

          <button 
            onClick={() => navigate('/products')}
            className="relative p-4 sm:p-6 overflow-hidden transition-all duration-300 border group bg-[#f7f7f8] dark:bg-[#18181b] border-[#e8e8ea] dark:border-[#27272a] rounded-xl shadow-sm hover:shadow-lg hover:border-[#d4d4d6] dark:hover:border-[#3f3f46]"
          >
            <div className="relative z-10">
              <div className="flex items-center justify-center w-10 h-10 sm:w-12 sm:h-12 mb-3 transition-transform bg-[#e8e8ea] dark:bg-[#27272a] rounded-xl group-hover:scale-110">
                <Package className="w-5 h-5 sm:w-6 sm:h-6 text-[#636366] dark:text-[#a1a1aa]" />
              </div>
              <p className="text-xs sm:text-sm font-medium text-[#3a3a3c] dark:text-[#fafafa]">Products</p>
            </div>
          </button>

          <button 
            onClick={() => navigate('/customers')}
            className="relative p-4 sm:p-6 overflow-hidden transition-all duration-300 border group bg-[#f7f7f8] dark:bg-[#18181b] border-[#e8e8ea] dark:border-[#27272a] rounded-xl shadow-sm hover:shadow-lg hover:border-[#d4d4d6] dark:hover:border-[#3f3f46]"
          >
            <div className="relative z-10">
              <div className="flex items-center justify-center w-10 h-10 sm:w-12 sm:h-12 mb-3 transition-transform bg-[#e8e8ea] dark:bg-[#27272a] rounded-xl group-hover:scale-110">
                <Users className="w-5 h-5 sm:w-6 sm:h-6 text-[#636366] dark:text-[#a1a1aa]" />
              </div>
              <p className="text-xs sm:text-sm font-medium text-[#3a3a3c] dark:text-[#fafafa]">Customers</p>
            </div>
          </button>

          <button 
            onClick={() => navigate('/sale-dues')}
            className="relative p-4 sm:p-6 overflow-hidden transition-all duration-300 border group bg-[#f7f7f8] dark:bg-[#18181b] border-[#e8e8ea] dark:border-[#27272a] rounded-xl shadow-sm hover:shadow-lg hover:border-[#d4d4d6] dark:hover:border-[#3f3f46]"
          >
            <div className="relative z-10">
              <div className="flex items-center justify-center w-10 h-10 sm:w-12 sm:h-12 mb-3 transition-transform bg-[#e8e8ea] dark:bg-[#27272a] rounded-xl group-hover:scale-110">
                <CreditCard className="w-5 h-5 sm:w-6 sm:h-6 text-[#636366] dark:text-[#a1a1aa]" />
              </div>
              <p className="text-xs sm:text-sm font-medium text-[#3a3a3c] dark:text-[#fafafa]">Dues</p>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
