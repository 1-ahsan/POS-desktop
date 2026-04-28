import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import tradeflowLogo from '../../assets/images/tradeflow.png';

export default function ProductCard() {
  const [isVisible, setIsVisible] = useState(true);
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    // Check if user has closed the card in current session
    const isClosed = sessionStorage.getItem('apexvim-card-closed');
    if (isClosed === 'true') {
      setIsVisible(false);
    }
  }, []);

  const handleClose = () => {
    setIsClosing(true);
    setTimeout(() => {
      setIsVisible(false);
      // Use sessionStorage so card reappears on app restart
      sessionStorage.setItem('apexvim-card-closed', 'true');
    }, 300);
  };

  if (!isVisible) return null;

  return (
    <div 
      className={`relative bg-[#f0f0f1] dark:bg-[#18181b] border border-[#e8e8ea] dark:border-[#e8e8ea] dark:border-[#27272a] rounded-xl p-3 shadow-lg transition-all duration-300 ${
        isClosing ? 'opacity-0 scale-95' : 'opacity-100 scale-100'
      }`}
    >
      <button
        onClick={handleClose}
        className="absolute -top-1 -right-1 w-6 h-6 flex items-center justify-center bg-[#e8e8ea] hover:bg-[#d4d4d6] dark:bg-[#27272a] dark:hover:bg-[#3f3f46] rounded-full text-[#636366] hover:text-[#48484a] dark:text-[#71717a] dark:hover:text-white transition-colors z-10"
        aria-label="Close"
      >
        <X className="w-4 h-4" />
      </button>

      <div className="flex items-start gap-3 mb-2">
        <img 
          src={tradeflowLogo} 
          alt="Tradeflow Prime Logo" 
          className="w-12 h-12 object-contain flex-shrink-0"
        />
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-bold text-[#48484a] dark:text-[#fafafa] mb-0.5">
            HatBrain 
          </h3>
          <a 
            href="https://apexvim.com" 
            target="_blank" 
            rel="noopener noreferrer"
            className="text-xs text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300 font-semibold transition-colors"
          >  
            hatbrain.tech
          </a>
          <p className="text-xs text-[#636366] dark:text-[#71717a] mt-0.5">
            +92 315 7632415
          </p>
        </div>
      </div>

      <p className="text-xs text-[#636366] dark:text-[#a1a1aa] leading-relaxed text-center">
        Let's build scalable and custom business products.
      </p>
    </div>
  );
}
