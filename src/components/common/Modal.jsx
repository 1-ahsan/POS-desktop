import { useEffect } from 'react';
import { X } from 'lucide-react';

export default function Modal({
  isOpen,
  onClose,
  title,
  children,
  size = 'md',
  showCloseButton = true
}) {
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };

    if (isOpen) {
      document.body.style.overflow = 'hidden';
    }

    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const sizeClasses = {
    sm: 'max-w-md',
    md: 'max-w-2xl',
    lg: 'max-w-4xl',
    large: 'max-w-4xl',
    xl: 'max-w-6xl'
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:block sm:p-0">
        {/* Backdrop */}
        <div
          className="fixed inset-0 transition-opacity bg-black/70 backdrop-blur-sm"
          onClick={onClose}
        />

        {/* Modal */}
        <div className={`
          inline-block align-bottom 
          bg-[#fefefe] dark:bg-[#111113] 
          rounded-xl text-left
          shadow-2xl shadow-black/20 dark:shadow-black/50
          border border-[#e8e8ea] dark:border-[#27272a]
          transform transition-all 
          sm:my-8 sm:align-middle sm:w-full 
          ${sizeClasses[size]}
        `}>
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#e8e8ea] dark:border-[#1f1f23]">
            <h3 className="text-base font-semibold text-[#3a3a3c] dark:text-[#fafafa]">
              {title}
            </h3>
            {showCloseButton && (
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg hover:bg-[#f0f0f1] dark:hover:bg-[#27272a] transition-colors"
              >
                <X className="w-4 h-4 text-[#8e8e93] dark:text-[#71717a]" />
              </button>
            )}
          </div>

          {/* Content */}
          <div className="px-6 py-5 bg-[#f7f7f8] dark:bg-[#0a0a0b] overflow-visible">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
