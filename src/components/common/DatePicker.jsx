import { useState, useRef, useEffect } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';

export default function DatePicker({
  label,
  value,
  onChange,
  placeholder = 'Select date...',
  required = false,
  error,
  disabled = false,
  className = ''
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const formatDate = (date) => {
    if (!date) return '';
    const d = new Date(date);
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  };

  const displayValue = value ? formatDate(value) : placeholder;

  const getDaysInMonth = (date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();

    const days = [];
    
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(null);
    }
    
    for (let i = 1; i <= daysInMonth; i++) {
      days.push(new Date(year, month, i));
    }

    return days;
  };

  const handleDateSelect = (date) => {
    if (!date) return;
    const formattedDate = date.toISOString().split('T')[0];
    onChange({ target: { value: formattedDate } });
    setIsOpen(false);
  };

  const handlePrevMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1));
  };

  const handleNextMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1));
  };

  const handleToday = () => {
    const today = new Date();
    handleDateSelect(today);
  };

  const handleClear = () => {
    onChange({ target: { value: '' } });
    setIsOpen(false);
  };

  const isToday = (date) => {
    if (!date) return false;
    const today = new Date();
    return date.toDateString() === today.toDateString();
  };

  const isSelected = (date) => {
    if (!date || !value) return false;
    const selectedDate = new Date(value);
    return date.toDateString() === selectedDate.toDateString();
  };

  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];
  
  const dayNames = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

  const days = getDaysInMonth(currentMonth);

  return (
    <div className={className} ref={dropdownRef}>
      {label && (
        <label className="block text-xs font-medium text-[#636366] dark:text-[#52525b] mb-2 uppercase tracking-wider">
          {label}
          {required && <span className="text-[#636366] dark:text-[#52525b] ml-1">*</span>}
        </label>
      )}
      
      <div className="relative">
        <button
          type="button"
          onClick={() => !disabled && setIsOpen(!isOpen)}
          disabled={disabled}
          className={`
            w-full px-3 py-2.5 pr-10
            bg-[#fefefe] dark:bg-[#111113] 
            border border-[#e8e8ea] dark:border-[#e8e8ea] dark:border-[#1f1f23]
            rounded-lg
            text-[#48484a] dark:text-[#fafafa] text-sm text-left
            transition-all duration-150
            focus:outline-none 
            focus:border-[#c0c0c2] dark:focus:border-[#3f3f46] 
            focus:bg-[#ffffff] dark:focus:bg-[#18181b]
            hover:bg-[#fefefe] dark:hover:bg-[#18181b] 
            hover:border-[#d4d4d6] dark:hover:border-[#e8e8ea] dark:border-[#27272a]
            ${disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}
            ${error ? 'border-[#aeaeb2] dark:border-[#52525b]' : ''}
            ${!value ? 'text-[#aeaeb2] dark:text-[#52525b]' : ''}
          `}
        >
          {displayValue}
        </button>
        
        <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
          <Calendar className="w-4 h-4 text-[#aeaeb2] dark:text-[#52525b]" />
        </div>

        {isOpen && !disabled && (
          <div className="absolute z-50 w-80 mt-2 bg-[#fefefe] dark:bg-[#111113] border border-[#e8e8ea] dark:border-[#e8e8ea] dark:border-[#1f1f23] rounded-lg shadow-2xl shadow-black/10 dark:shadow-black/50 p-4">
            {/* Month/Year Header */}
            <div className="flex items-center justify-between mb-4">
              <button
                type="button"
                onClick={handlePrevMonth}
                className="p-1 hover:bg-[#f0f0f1] dark:hover:bg-[#18181b] rounded transition-colors"
              >
                <ChevronLeft className="w-5 h-5 text-[#636366] dark:text-[#a1a1aa]" />
              </button>
              
              <div className="text-sm font-medium text-[#48484a] dark:text-[#fafafa]">
                {monthNames[currentMonth.getMonth()]} {currentMonth.getFullYear()}
              </div>
              
              <button
                type="button"
                onClick={handleNextMonth}
                className="p-1 hover:bg-[#f0f0f1] dark:hover:bg-[#18181b] rounded transition-colors"
              >
                <ChevronRight className="w-5 h-5 text-[#636366] dark:text-[#a1a1aa]" />
              </button>
            </div>

            {/* Day Names */}
            <div className="grid grid-cols-7 gap-1 mb-2">
              {dayNames.map(day => (
                <div key={day} className="text-center text-xs font-medium text-[#8e8e93] dark:text-[#71717a] py-1">
                  {day}
                </div>
              ))}
            </div>

            {/* Calendar Days */}
            <div className="grid grid-cols-7 gap-1">
              {days.map((date, index) => (
                <button
                  key={index}
                  type="button"
                  onClick={() => handleDateSelect(date)}
                  disabled={!date}
                  className={`
                    py-2 text-sm rounded transition-all duration-150
                    ${!date ? 'invisible' : ''}
                    ${isSelected(date) 
                      ? 'bg-[#e8e8ea] dark:bg-[#27272a] text-[#48484a] dark:text-[#fafafa] font-medium' 
                      : isToday(date)
                      ? 'bg-[#f0f0f1] dark:bg-[#18181b] text-[#48484a] dark:text-[#fafafa] border border-[#d4d4d6] dark:border-[#3f3f46]'
                      : 'text-[#636366] dark:text-[#a1a1aa] hover:bg-[#f0f0f1] dark:hover:bg-[#18181b] hover:text-[#48484a] dark:hover:text-[#fafafa]'
                    }
                  `}
                >
                  {date ? date.getDate() : ''}
                </button>
              ))}
            </div>

            {/* Footer Buttons */}
            <div className="flex items-center justify-between mt-4 pt-3 border-t border-[#e8e8ea] dark:border-[#e8e8ea] dark:border-[#1f1f23]">
              <button
                type="button"
                onClick={handleClear}
                className="text-sm text-[#636366] dark:text-[#a1a1aa] hover:text-[#48484a] dark:hover:text-[#fafafa] transition-colors"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={handleToday}
                className="text-sm text-[#636366] dark:text-[#a1a1aa] hover:text-[#48484a] dark:hover:text-[#fafafa] transition-colors"
              >
                Today
              </button>
            </div>
          </div>
        )}
      </div>
      
      {error && (
        <p className="mt-1 text-xs text-[#aeaeb2] dark:text-[#52525b]">{error}</p>
      )}
    </div>
  );
}
