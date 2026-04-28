import { useState, useRef, useEffect, Children, isValidElement } from 'react';
import { ChevronDown, Check } from 'lucide-react';

export default function Select({
  label,
  value,
  onChange,
  options = [],
  placeholder = 'Select...',
  required = false,
  error,
  disabled = false,
  className = '',
  children
}) {
  const [isOpen, setIsOpen] = useState(false);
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

  // Convert children (native options) to options array if provided
  const derivedOptions = children 
    ? Children.toArray(children)
        .filter(child => isValidElement(child) && child.type === 'option')
        .map(child => ({
          value: child.props.value,
          label: child.props.children
        }))
        .filter(opt => opt.value !== '') // Remove placeholder option
    : options;

  const selectedOption = derivedOptions.find(opt => opt.value === value);
  const displayValue = selectedOption ? selectedOption.label : placeholder;

  const handleSelect = (optionValue) => {
    onChange({ target: { value: optionValue } });
    setIsOpen(false);
  };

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
            border border-[#e8e8ea] dark:border-[#1f1f23]
            rounded-lg
            text-[#48484a] dark:text-[#fafafa] text-sm text-left
            transition-all duration-150
            focus:outline-none 
            focus:border-[#c0c0c2] dark:focus:border-[#3f3f46] 
            focus:bg-[#ffffff] dark:focus:bg-[#18181b]
            hover:bg-[#fefefe] dark:hover:bg-[#18181b] 
            hover:border-[#d4d4d6] dark:hover:border-[#27272a]
            ${disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}
            ${error ? 'border-[#aeaeb2] dark:border-[#52525b]' : ''}
            ${!selectedOption ? 'text-[#aeaeb2] dark:text-[#52525b]' : ''}
          `}
        >
          {displayValue}
        </button>
        
        <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
          <ChevronDown className={`w-4 h-4 text-[#aeaeb2] dark:text-[#52525b] transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
        </div>

        {isOpen && !disabled && derivedOptions.length > 0 && (
          <div className="absolute z-[100] w-full mt-2 bg-[#fefefe] dark:bg-[#111113] border border-[#e8e8ea] dark:border-[#1f1f23] rounded-lg shadow-2xl shadow-black/10 dark:shadow-black/50 max-h-60 overflow-y-auto">
            {derivedOptions.map((option, index) => (
              <button
                key={option.value || index}
                type="button"
                onClick={() => handleSelect(option.value)}
                className={`
                  w-full px-4 py-3 text-left text-sm
                  transition-all duration-150
                  flex items-center justify-between
                  ${value === option.value 
                    ? 'bg-[#e8e8ea] dark:bg-[#27272a] text-[#48484a] dark:text-[#fafafa]' 
                    : 'text-[#636366] dark:text-[#a1a1aa] hover:bg-[#f0f0f1] dark:hover:bg-[#18181b] hover:text-[#48484a] dark:hover:text-[#fafafa]'
                  }
                  ${index === 0 ? 'rounded-t-lg' : ''}
                  ${index === derivedOptions.length - 1 ? 'rounded-b-lg' : ''}
                `}
              >
                <span>{option.label}</span>
                {value === option.value && (
                  <Check className="w-4 h-4 text-[#8e8e93] dark:text-[#71717a]" />
                )}
              </button>
            ))}
          </div>
        )}
      </div>
      
      {error && (
        <p className="mt-1 text-xs text-[#aeaeb2] dark:text-[#52525b]">{error}</p>
      )}
    </div>
  );
}
