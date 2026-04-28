import { useState, useEffect, useRef } from 'react';
import { Bell, X } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

export default function LowStockNotification() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [isVisible, setIsVisible] = useState(false);
  const previousLowStockRef = useRef(new Set());
  const checkIntervalRef = useRef(null);
  const hasShownInitialRef = useRef(false);

  const checkLowStock = async (isInitial = false) => {
    try {
      const lowStockProducts = await window.electronAPI.dbAll(
        `SELECT id, name, stock, lowStockThreshold 
         FROM products 
         WHERE isDeleted = 0 AND stock < lowStockThreshold 
         ORDER BY stock ASC 
         LIMIT 10`,
        []
      );

      const currentLowStockIds = new Set(lowStockProducts.map(p => p.id));
      const previousIds = previousLowStockRef.current;
      const newLowStockProducts = lowStockProducts.filter(p => !previousIds.has(p.id));
      previousLowStockRef.current = currentLowStockIds;

      if (isInitial && lowStockProducts.length > 0 && !hasShownInitialRef.current) {
        hasShownInitialRef.current = true;
        addNotification({
          id: Date.now(),
          type: 'initial',
          count: lowStockProducts.length,
          products: lowStockProducts.slice(0, 5),
          message: `${lowStockProducts.length} ${lowStockProducts.length === 1 ? 'product' : 'products'} low on stock`
        });
      } else if (!isInitial && newLowStockProducts.length > 0) {
        newLowStockProducts.forEach(product => {
          addNotification({
            id: Date.now() + product.id,
            type: 'realtime',
            message: `${product.name} - ${product.stock} left`
          });
        });
      }
    } catch (error) {
      console.error('Error checking low stock:', error);
    }
  };

  const addNotification = (notification) => {
    setNotifications(prev => {
      if (prev.some(n => n.id === notification.id)) return prev;
      return [...prev, notification];
    });
    setIsVisible(true);
    setTimeout(() => dismissNotification(notification.id), 6000);
  };

  const dismissNotification = (id) => {
    setNotifications(prev => {
      const updated = prev.filter(n => n.id !== id);
      if (updated.length === 0) setIsVisible(false);
      return updated;
    });
  };

  const handleClick = () => {
    navigate('/products');
    setNotifications([]);
    setIsVisible(false);
  };

  useEffect(() => {
    if (!user || location.pathname === '/login') return;
    const initialTimeout = setTimeout(() => checkLowStock(true), 1500);
    checkIntervalRef.current = setInterval(() => checkLowStock(false), 30000);
    return () => {
      clearTimeout(initialTimeout);
      if (checkIntervalRef.current) clearInterval(checkIntervalRef.current);
    };
  }, [user, location.pathname]);

  useEffect(() => {
    if (!user) {
      hasShownInitialRef.current = false;
      previousLowStockRef.current = new Set();
      setNotifications([]);
      setIsVisible(false);
    }
  }, [user]);

  if (!user || location.pathname === '/login') return null;
  if (!isVisible || notifications.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-[9999] flex flex-col gap-2 max-w-xs">
      {notifications.map((notification) => (
        <div
          key={notification.id}
          className="animate-slide-in-right bg-white dark:bg-[#1f1f23] border border-gray-200 dark:border-[#3f3f46] rounded-xl shadow-lg overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center gap-2.5 px-3 py-2 border-b border-gray-100 dark:border-[#27272a]">
            <div className="relative">
              <Bell className="w-4 h-4 text-gray-500 dark:text-[#a1a1aa] animate-bell-ring" />
              <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 bg-amber-500 rounded-full" />
            </div>
            <span className="flex-1 text-xs font-medium text-gray-600 dark:text-[#a1a1aa]">
              Low Stock Alert
            </span>
            <button
              onClick={() => dismissNotification(notification.id)}
              className="p-0.5 rounded text-gray-400 hover:text-gray-600 dark:text-[#71717a] dark:hover:text-[#a1a1aa] transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Product list */}
          <div className="px-3 py-2">
            {notification.products ? (
              <div className="space-y-1.5">
                {notification.products.map(product => (
                  <div 
                    key={product.id}
                    onClick={handleClick}
                    className="flex items-center justify-between text-xs cursor-pointer hover:bg-gray-50 dark:hover:bg-[#27272a] rounded px-1.5 py-1 -mx-1.5 transition-colors"
                  >
                    <span className="text-gray-700 dark:text-[#e4e4e7] truncate">{product.name}</span>
                    <span className="text-gray-500 dark:text-[#71717a] ml-2 flex-shrink-0">{product.stock} left</span>
                  </div>
                ))}
                {notification.count > 5 && (
                  <div 
                    onClick={handleClick}
                    className="text-xs text-gray-500 dark:text-[#71717a] cursor-pointer hover:underline text-center pt-1"
                  >
                    +{notification.count - 5} more
                  </div>
                )}
              </div>
            ) : (
              <span 
                onClick={handleClick}
                className="text-xs text-gray-700 dark:text-[#e4e4e7] cursor-pointer hover:underline"
              >
                {notification.message}
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
