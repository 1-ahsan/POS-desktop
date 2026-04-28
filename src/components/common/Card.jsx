export default function Card({ title, value, icon: Icon, trend, onClick, className = '', children }) {
  const baseClasses = `
    bg-[#fefefe] dark:bg-[#111113] 
    rounded-xl 
    border border-[#e8e8ea] dark:border-[#1f1f23]
    p-4 sm:p-6 
    transition-all duration-200
    shadow-sm hover:shadow-md
    overflow-visible
  `;

  const hoverClasses = onClick ? 'cursor-pointer hover:border-[#d4d4d6] dark:hover:border-[#27272a] hover:bg-[#f7f7f8] dark:hover:bg-[#18181b]' : '';

  // If children are provided, render as a wrapper card
  if (children) {
    return (
      <div
        className={`${baseClasses} ${hoverClasses} ${className}`}
        onClick={onClick}
      >
        {children}
      </div>
    );
  }

  // Otherwise render as a stats card
  return (
    <div
      className={`${baseClasses} ${hoverClasses} ${className}`}
      onClick={onClick}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-[#8e8e93] dark:text-[#71717a] uppercase tracking-wider mb-2">
            {title}
          </p>
          <p className="text-3xl sm:text-4xl font-bold text-[#2c2c2e] dark:text-[#fafafa] break-words">
            {value}
          </p>
          {trend && (
            <p className="text-xs font-medium text-[#8e8e93] dark:text-[#52525b] mt-2">
              {trend.positive ? '↑' : '↓'} {trend.value}
            </p>
          )}
        </div>
        {Icon && (
          <div className="p-3 bg-[#f0f0f1] dark:bg-[#1f1f23] rounded-lg flex-shrink-0">
            <Icon className="w-5 h-5 text-[#8e8e93] dark:text-[#71717a]" />
          </div>
        )}
      </div>
    </div>
  );
}
