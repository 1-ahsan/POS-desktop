import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useApp } from '../../contexts/AppContext';
import { useTheme } from '../../contexts/ThemeContext';
import { Sun, Moon, LogOut, User, Settings, ChevronDown } from 'lucide-react';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { settings } = useApp();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSettings = () => {
    setShowDropdown(false);
    navigate('/settings');
  };

  const handleLogout = () => {
    setShowDropdown(false);
    logout();
  };

  return (
    <div className="h-16 bg-[#fefefe] dark:bg-[#0a0a0b] border-b border-[#e8e8ea] dark:border-[#e8e8ea] dark:border-[#27272a] flex items-center justify-between px-4 sm:px-6 flex-shrink-0">
      <div className="flex-1 min-w-0 flex items-center gap-3">
        {settings?.businessLogo && (
          <img 
            src={settings.businessLogo} 
            alt="Logo" 
            className="h-10 w-10 object-contain"
          />
        )}
        <h2 className="text-lg sm:text-xl font-bold text-[#48484a] dark:text-[#fafafa] truncate">
          {settings?.businessName || 'Electronic Accessories Store'}
        </h2>
      </div>

      <div className="flex items-center space-x-2 sm:space-x-4 flex-shrink-0">
        <button
          onClick={toggleTheme}
          className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-[#1f1f23] transition-colors"
          title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
        >
          {theme === 'light' ? (
            <Moon className="w-5 h-5 text-[#636366] dark:text-[#a1a1aa]" />
          ) : (
            <Sun className="w-5 h-5 text-[#636366] dark:text-[#a1a1aa]" />
          )}
        </button>

        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setShowDropdown(!showDropdown)}
            className="flex items-center space-x-2 px-3 py-2 bg-[#f0f0f1] dark:bg-[#1f1f23] rounded-lg hover:bg-[#e8e8ea] dark:hover:bg-[#27272a] transition-colors border border-[#e8e8ea] dark:border-[#e8e8ea] dark:border-[#27272a]"
          >
            <User className="w-4 h-4 text-[#636366] dark:text-[#a1a1aa]" />
            <span className="text-sm font-medium text-[#48484a] dark:text-[#fafafa] hidden sm:inline">
              {user?.username}
            </span>
            <ChevronDown className={`w-4 h-4 text-[#636366] dark:text-[#a1a1aa] transition-transform ${showDropdown ? 'rotate-180' : ''}`} />
          </button>

          {showDropdown && (
            <div className="absolute right-0 mt-2 w-48 bg-[#fefefe] dark:bg-[#111113] rounded-xl shadow-lg border border-[#e8e8ea] dark:border-[#e8e8ea] dark:border-[#27272a] py-1 z-50">
              <button
                onClick={handleSettings}
                className="w-full flex items-center space-x-2 px-4 py-2.5 text-sm text-[#636366] dark:text-[#a1a1aa] hover:bg-[#f0f0f1] dark:hover:bg-[#1f1f23] hover:text-[#48484a] dark:hover:text-[#fafafa] transition-colors"
              >
                <Settings className="w-4 h-4" />
                <span>Settings</span>
              </button>
              <div className="border-t border-[#e8e8ea] dark:border-[#e8e8ea] dark:border-[#27272a] my-1"></div>
              <button
                onClick={handleLogout}
                className="w-full flex items-center space-x-2 px-4 py-2.5 text-sm text-[#636366] dark:text-[#a1a1aa] hover:bg-[#f0f0f1] dark:hover:bg-[#27272a] transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
