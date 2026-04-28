import { useState, useEffect } from 'react';
import { Minus, Square, X, Maximize2 } from 'lucide-react';
import { useTheme } from '../../contexts/ThemeContext';
import tradeflowLogo from '../../assets/images/tradeflow.png'  
  
export default function CustomTitleBar() {
  const [isMaximized, setIsMaximized] = useState(false);
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  useEffect(() => {      
    checkMaximized();
  }, []);

  const checkMaximized = async () => {
    const maximized = await window.electronAPI.windowIsMaximized();
    setIsMaximized(maximized);
  };

  const handleMinimize = () => {
    window.electronAPI.windowMinimize();
  };

  const handleMaximize = async () => {
    await window.electronAPI.windowMaximize();
    checkMaximized();
  };

  const handleClose = () => {
    window.electronAPI.windowClose();
  };

  return (
    <div 
      className={`flex items-center justify-between h-10 select-none transition-colors ${
        isDark 
          ? 'bg-[#0a0a0b] border-b border-gray-800/50' 
          : 'bg-white/80 border-b border-gray-200/60 shadow-sm backdrop-blur-xl'
      }`}
      style={{ WebkitAppRegion: 'drag' }}
    >
      {/* Logo and Title */}
      <div className="flex items-center gap-2.5 px-4">
        <img 
          src={tradeflowLogo} 
          alt="Tradeflow Prime" 
          className="w-6 h-6 object-contain"
        />
        <span className={`text-sm font-semibold tracking-tight ${
          isDark ? 'text-gray-100' : 'text-gray-800'
        }`}>
          Tradeflow Prime
        </span>
      </div>

      {/* Window Controls */}
      <div className="flex" style={{ WebkitAppRegion: 'no-drag' }}>
        <button
          onClick={handleMinimize}
          className={`h-10 w-12 flex items-center justify-center transition-all ${
            isDark 
              ? 'hover:bg-gray-800/60 active:bg-gray-700/60' 
              : 'hover:bg-gray-100/80 active:bg-gray-200/80'
          }`}
          title="Minimize"
        >
          <Minus className={`w-4 h-4 ${isDark ? 'text-gray-400' : 'text-gray-600'}`} />
        </button>
        <button
          onClick={handleMaximize}
          className={`h-10 w-12 flex items-center justify-center transition-all ${
            isDark 
              ? 'hover:bg-gray-800/60 active:bg-gray-700/60' 
              : 'hover:bg-gray-100/80 active:bg-gray-200/80'
          }`}
          title={isMaximized ? 'Restore' : 'Maximize'}
        >
          {isMaximized ? (
            <Square className={`w-3.5 h-3.5 ${isDark ? 'text-gray-400' : 'text-gray-600'}`} />
          ) : (
            <Maximize2 className={`w-3.5 h-3.5 ${isDark ? 'text-gray-400' : 'text-gray-600'}`} />
          )}
        </button>
        <button
          onClick={handleClose}
          className={`h-10 w-12 flex items-center justify-center transition-all ${
            isDark 
              ? 'hover:bg-red-600/90 active:bg-red-700' 
              : 'hover:bg-red-500 active:bg-red-600'
          } group`}
          title="Close"
        >
          <X className={`w-4 h-4 transition-colors ${
            isDark 
              ? 'text-gray-400 group-hover:text-white' 
              : 'text-gray-600 group-hover:text-white'
          }`} />
        </button>
      </div>
    </div>
  );
}
