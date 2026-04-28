export default function Input({
  label,
  name,
  type = 'text',
  value,
  onChange,
  placeholder,
  required = false,
  error,
  disabled = false,
  min,
  max,
  step,
  className = '',
  icon: Icon,
  integerOnly = false
}) {
  // Handle input to block decimal values when integerOnly is true
  const handleChange = (e) => {
    if (integerOnly && type === 'number') {
      // Remove any decimal points and non-integer characters
      const newValue = e.target.value.replace(/[^0-9]/g, '');
      e.target.value = newValue;
    }
    onChange(e);
  };

  // Block decimal point key press
  const handleKeyDown = (e) => {
    if (integerOnly && type === 'number') {
      // Block decimal point, minus (if min >= 0), and 'e' for scientific notation
      if (e.key === '.' || e.key === 'e' || e.key === 'E' || e.key === '+') {
        e.preventDefault();
      }
    }
  };

  // Block paste of decimal values
  const handlePaste = (e) => {
    if (integerOnly && type === 'number') {
      const pastedData = e.clipboardData.getData('text');
      if (pastedData.includes('.') || pastedData.includes('e') || pastedData.includes('E')) {
        e.preventDefault();
      }
    }
  };

  return (
    <div className={className}>
      {label && (
        <label className="block text-xs font-medium text-[#636366] dark:text-[#71717a] mb-2 uppercase tracking-wide">
          {label}
          {required && <span className="text-[#636366] dark:text-[#71717a] ml-1">*</span>}
        </label>
      )}
      <div className="relative">
        {Icon && (
          <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
            <Icon className="w-4 h-4 text-[#aeaeb2] dark:text-[#52525b]" />
          </div>
        )}
        <input
          type={type}
          name={name}
          value={value}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          min={min}
          max={max}
          step={integerOnly ? "1" : step}
          className={`
            w-full ${Icon ? 'pl-10' : 'px-3'} py-2.5
            bg-[#fefefe] dark:bg-[#18181b] 
            border border-[#e8e8ea] dark:border-[#e8e8ea] dark:border-[#27272a] rounded-lg 
            text-[#48484a] dark:text-[#fafafa] text-sm
            placeholder-[#aeaeb2] dark:placeholder-[#52525b]
            transition-all duration-150
            focus:outline-none 
            focus:border-[#c0c0c2] dark:focus:border-[#3f3f46] 
            focus:bg-[#ffffff] dark:focus:bg-[#1f1f23]
            hover:border-[#d4d4d6] dark:hover:border-[#3f3f46] 
            hover:bg-[#fefefe] dark:hover:bg-[#1f1f23]
            ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
            ${error ? 'border-red-500/50' : ''}
          `}
        />
      </div>
      {error && (
        <p className="mt-1.5 text-xs text-[#8e8e93] dark:text-[#71717a]">{error}</p>
      )}
    </div>
  );
}
