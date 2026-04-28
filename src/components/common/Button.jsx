import { Loader2 } from 'lucide-react';

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  icon: Icon,
  onClick,
  type = 'button',
  className = ''
}) {
  const baseClasses = `
    inline-flex items-center justify-center font-medium rounded-lg 
    transition-all duration-200 ease-out
    focus:outline-none focus:ring-2 focus:ring-offset-0
    disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none
    active:scale-[0.98]
  `;
  
  const variantClasses = {
    primary: `
      bg-[#e8e8ea] dark:bg-[#27272a] hover:bg-[#d4d4d6] dark:hover:bg-[#3f3f46] 
      focus:ring-[#c0c0c2]/40 dark:focus:ring-[#52525b]/40
      shadow-sm hover:shadow-md
      text-[#48484a] dark:text-[#fafafa]
      border border-[#d4d4d6] dark:border-[#3f3f46]
    `,
    secondary: `
      bg-[#f7f7f8] dark:bg-[#18181b] text-[#636366] dark:text-[#a1a1aa] 
      hover:bg-[#f0f0f1] dark:hover:bg-[#27272a] hover:text-[#48484a] dark:hover:text-[#fafafa]
      focus:ring-[#c0c0c2]/40 dark:focus:ring-[#3f3f46]/40
      border border-[#e8e8ea] dark:border-[#e8e8ea] dark:border-[#27272a]
    `,
    success: `
      bg-[#e8e8ea] dark:bg-[#27272a] text-[#48484a] dark:text-[#fafafa] 
      hover:bg-[#d4d4d6] dark:hover:bg-[#3f3f46] 
      focus:ring-[#c0c0c2]/40 dark:focus:ring-[#52525b]/40
      shadow-sm hover:shadow-md
      border border-[#d4d4d6] dark:border-[#3f3f46]
    `,
    danger: `
      bg-[#fef2f2] dark:bg-[#27272a] text-[#dc2626] dark:text-[#fafafa] 
      hover:bg-[#fee2e2] dark:hover:bg-[#3f3f46] 
      focus:ring-[#fca5a5]/40 dark:focus:ring-[#52525b]/40
      shadow-sm hover:shadow-md
      border border-[#fecaca] dark:border-[#3f3f46]
    `,
    outline: `
      bg-transparent border border-[#e8e8ea] dark:border-[#e8e8ea] dark:border-[#27272a] text-[#636366] dark:text-[#a1a1aa] 
      hover:bg-[#f7f7f8] dark:hover:bg-[#27272a] hover:text-[#48484a] dark:hover:text-[#fafafa]
      focus:ring-[#c0c0c2]/40 dark:focus:ring-[#3f3f46]/40
    `,
    ghost: `
      bg-transparent text-[#636366] dark:text-[#a1a1aa] 
      hover:bg-[#f0f0f1] dark:hover:bg-[#27272a] hover:text-[#48484a] dark:hover:text-[#fafafa]
      focus:ring-[#c0c0c2]/40 dark:focus:ring-[#3f3f46]/40
    `
  };

  const sizeClasses = {
    xs: 'px-2.5 py-1 text-xs gap-1.5',
    sm: 'px-3 py-1.5 text-sm gap-2',
    md: 'px-4 py-2 text-sm gap-2',
    lg: 'px-5 py-2.5 text-base gap-2.5'
  };

  const iconSizes = {
    xs: 'w-3 h-3',
    sm: 'w-3.5 h-3.5',
    md: 'w-4 h-4',
    lg: 'w-5 h-5'
  };

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={`${baseClasses} ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
    >
      {loading ? (
        <>
          <Loader2 className={`${iconSizes[size]} animate-spin`} />
          <span>Processing...</span>
        </>
      ) : (
        <>
          {Icon && <Icon className={iconSizes[size]} />}
          {children}
        </>
      )}
    </button>
  );
}
