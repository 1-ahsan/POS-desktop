import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Users,
  Building2,
  FolderTree,
  Box,
  Settings,
  ArrowLeftRight,
  FileText,
  CreditCard,
  ChevronLeft,
  ChevronRight,
  ChevronDown
} from 'lucide-react';
import ProductCard from './ProductCard';

export default function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const [expandedSections, setExpandedSections] = useState({
    sales: false,
    purchases: false,
    utilities: false
  });
  const location = useLocation();

  // Auto-expand section when route changes (for keyboard shortcuts)
  useEffect(() => {
    const path = location.pathname;
    
    // Sales section routes
    if (['/sales', '/sale-returns', '/sale-dues', '/sale-report'].includes(path)) {
      setExpandedSections(prev => ({ ...prev, sales: true }));
    }
    // Purchases section routes
    else if (['/purchases', '/purchase-returns', '/purchase-dues', '/purchase-report'].includes(path)) {
      setExpandedSections(prev => ({ ...prev, purchases: true }));
    }
    // Utilities section routes
    else if (['/customers', '/suppliers', '/categories', '/products'].includes(path)) {
      setExpandedSections(prev => ({ ...prev, utilities: true }));
    }
  }, [location.pathname]);

  const menuItems = [
    { path: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { 
      id: 'sales',
      label: 'Sales',
      icon: ShoppingCart,
      items: [
        { path: '/sales', icon: ShoppingCart, label: 'New Sale' },
        { path: '/sale-returns', icon: ArrowLeftRight, label: 'Returns' },
        { path: '/sale-dues', icon: CreditCard, label: 'Dues' },
        { path: '/sale-report', icon: FileText, label: 'Reports' }
      ]
    },
    {
      id: 'purchases',
      label: 'Purchases',
      icon: Package,
      items: [
        { path: '/purchases', icon: Package, label: 'New Purchase' },
        { path: '/purchase-returns', icon: ArrowLeftRight, label: 'Returns' },
        { path: '/purchase-dues', icon: CreditCard, label: 'Dues' },
        { path: '/purchase-report', icon: FileText, label: 'Reports' }
      ]
    },
    {
      id: 'utilities',
      label: 'Utilities',
      icon: Box,
      items: [
        { path: '/customers', icon: Users, label: 'Customers' },
        { path: '/suppliers', icon: Building2, label: 'Suppliers' },
        { path: '/categories', icon: FolderTree, label: 'Categories' },
        { path: '/products', icon: Box, label: 'Products' }
      ]
    },
    { path: '/settings', icon: Settings, label: 'Settings' }
  ];

  const isActive = (path) => location.pathname === path;
  
  const isSectionActive = (items) => {
    return items?.some(item => location.pathname === item.path);
  };

  const toggleSection = (sectionId) => {
    setExpandedSections(prev => ({
      ...prev,
      [sectionId]: !prev[sectionId]
    }));
  };

  const renderMenuItem = (item) => {
    if (item.items) {
      const Icon = item.icon;
      const isExpanded = expandedSections[item.id];
      const hasActiveChild = isSectionActive(item.items);

      return (
        <div key={item.id} className="mb-1">
          <button
            onClick={() => !collapsed && toggleSection(item.id)}
            className={`w-full flex items-center justify-between px-3 py-2.5 text-sm font-medium rounded-lg transition-all duration-200 group ${
              hasActiveChild
                ? 'bg-[#e8e8ea] dark:bg-[#27272a] text-[#48484a] dark:text-[#fafafa]'
                : 'text-[#636366] dark:text-[#a1a1aa] hover:bg-[#f0f0f1] dark:hover:bg-[#1f1f23] hover:text-[#48484a] dark:hover:text-[#fafafa]'
            } ${collapsed ? 'justify-center' : ''}`}
            title={collapsed ? item.label : ''}
          >
            <div className="flex items-center min-w-0">
              <Icon className={`w-5 h-5 flex-shrink-0 ${collapsed ? '' : 'mr-3'}`} />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </div>
            {!collapsed && (
              <ChevronDown 
                className={`w-4 h-4 flex-shrink-0 transition-transform duration-200 ${
                  isExpanded ? 'rotate-180' : ''
                }`}
              />
            )}
          </button>
          
          {!collapsed && (
            <div 
              className={`overflow-hidden transition-all duration-300 ease-in-out ${
                isExpanded ? 'max-h-96 opacity-100 mt-1' : 'max-h-0 opacity-0'
              }`}
            >
              <div className="ml-3 pl-3 border-l-2 border-[#e8e8ea] dark:border-[#27272a] space-y-0.5">
                {item.items.map(subItem => {
                  const SubIcon = subItem.icon;
                  return (
                    <Link
                      key={subItem.path}
                      to={subItem.path}
                      className={`flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-all duration-200 ${
                        isActive(subItem.path)
                          ? 'bg-[#e8e8ea] dark:bg-[#27272a] text-[#48484a] dark:text-[#fafafa]'
                          : 'text-[#636366] dark:text-[#71717a] hover:bg-[#f0f0f1] dark:hover:bg-[#1f1f23] hover:text-[#48484a] dark:hover:text-[#fafafa]'
                      }`}
                    >
                      <SubIcon className="w-4 h-4 mr-2.5 flex-shrink-0" />
                      <span className="truncate">{subItem.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      );
    }

    const Icon = item.icon;
    return (
      <Link
        key={item.path}
        to={item.path}
        className={`flex items-center px-3 py-2.5 text-sm font-medium rounded-lg transition-all duration-200 mb-1 ${
          isActive(item.path)
            ? 'bg-[#e8e8ea] dark:bg-[#27272a] text-[#48484a] dark:text-[#fafafa]'
            : 'text-[#636366] dark:text-[#a1a1aa] hover:bg-[#f0f0f1] dark:hover:bg-[#1f1f23] hover:text-[#48484a] dark:hover:text-[#fafafa]'
        } ${collapsed ? 'justify-center' : ''}`}
        title={collapsed ? item.label : ''}
      >
        <Icon className={`w-5 h-5 flex-shrink-0 ${collapsed ? '' : 'mr-3'}`} />
        {!collapsed && <span className="truncate">{item.label}</span>}
      </Link>
    );
  };

  return (
    <div className={`${collapsed ? 'w-16' : 'w-64'} bg-[#fefefe] dark:bg-[#0a0a0b] border-r border-[#e8e8ea] dark:border-[#27272a] flex flex-col transition-all duration-300 flex-shrink-0`}>
      <div className="h-16 flex items-center justify-between px-3 border-b border-[#e8e8ea] dark:border-[#27272a] flex-shrink-0">
        {!collapsed && (  
          <h1 className="text-lg font-bold text-[#48484a] dark:text-[#fafafa]">
            Tradeflow Prime
          </h1>
        )}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="p-2 rounded-lg hover:bg-[#f0f0f1] dark:hover:bg-[#1f1f23] transition-colors"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? (
            <ChevronRight className="w-5 h-5 text-[#636366] dark:text-[#a1a1aa]" />
          ) : (
            <ChevronLeft className="w-5 h-5 text-[#636366] dark:text-[#a1a1aa]" />
          )}
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto py-4 px-2 scrollbar-hide">
        {menuItems.map(item => renderMenuItem(item))}
      </nav>

      {!collapsed && (
        <div className="p-3 border-t border-[#e8e8ea] dark:border-[#27272a] space-y-3">
          <ProductCard />
          <div className="text-xs text-[#8e8e93] dark:text-[#71717a] text-center">
            v1.0.0
          </div>
        </div>
      )}
    </div>
  );
}
