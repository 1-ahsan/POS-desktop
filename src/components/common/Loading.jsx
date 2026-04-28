import { Loader2 } from 'lucide-react';

export default function Loading({ size = 'md', text = 'Loading...' }) {
  const sizeClasses = {
    sm: 'w-4 h-4',
    md: 'w-8 h-8',
    lg: 'w-12 h-12'
  };

  return (
    <div className="flex flex-col items-center justify-center py-12">
      <Loader2 className={`${sizeClasses[size]} animate-spin text-[#a1a1aa]`} />
      {text && (
        <p className="mt-4 text-sm text-gray-600 dark:text-[#71717a]">{text}</p>
      )}
    </div>
  );
}
