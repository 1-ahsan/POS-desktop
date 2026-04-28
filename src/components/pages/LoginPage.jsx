import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { Lock, User, AlertCircle } from 'lucide-react';
import Button from '../common/Button';
import tradeflowLogo from '../../assets/images/tradeflow.png';

export default function LoginPage() {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [businessName, setBusinessName] = useState('ApexVim Manager');

  useEffect(() => {
    // Load business name from settings
    const loadBusinessName = async () => {
      try {
        const result = await window.electronAPI.dbGet(
          'SELECT businessName FROM settings LIMIT 1',
          []
        );
        if (result && result.businessName) {
          setBusinessName(result.businessName);
        }
      } catch (error) {
        console.error('Error loading business name:', error);
      }
    };
    loadBusinessName();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const result = await login(username, password);

    if (!result.success) {
      setError(result.error);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-[#0a0a0b] px-4">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <div className="mx-auto h-20 w-20 bg-[#e8e8ea] dark:bg-[#27272a] rounded-2xl flex items-center justify-center mb-4 shadow-lg shadow-black/10 dark:shadow-black/25 p-3">
            <img 
              src={tradeflowLogo} 
              alt="Tradeflow Prime" 
              className="w-full h-full object-contain"
            />
          </div>
          <h2 className="text-3xl font-bold text-[#48484a] dark:text-[#48484a] dark:text-[#fafafa]">
            {businessName}
          </h2>
          <p className="mt-2 text-sm text-gray-600 dark:text-[#71717a]">
            Sign in to manage your business
          </p>
        </div>

        <div className="mt-8 bg-white dark:bg-[#111113] rounded-2xl shadow-xl dark:shadow-black/50 border border-gray-200 dark:border-[#e8e8ea] dark:border-[#27272a] p-8">
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <div className="flex items-center space-x-2 p-3 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 rounded-lg">
                <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
                <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-[#a1a1aa] mb-2">
                Username
              </label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400 dark:text-[#71717a]" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  className="w-full pl-10 pr-4 py-2.5 border border-gray-300 dark:border-[#e8e8ea] dark:border-[#27272a] rounded-lg bg-white dark:bg-[#111113] text-[#48484a] dark:text-[#48484a] dark:text-[#fafafa] placeholder-gray-400 dark:placeholder-[#71717a] focus:ring-2 focus:ring-[#3f3f46]/40 focus:border-[#d4d4d6] dark:border-[#3f3f46] transition-all duration-200"
                  placeholder="Enter your username"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-[#a1a1aa] mb-2">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400 dark:text-[#71717a]" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full pl-10 pr-4 py-2.5 border border-gray-300 dark:border-[#e8e8ea] dark:border-[#27272a] rounded-lg bg-white dark:bg-[#111113] text-[#48484a] dark:text-[#48484a] dark:text-[#fafafa] placeholder-gray-400 dark:placeholder-[#71717a] focus:ring-2 focus:ring-[#3f3f46]/40 focus:border-[#d4d4d6] dark:border-[#3f3f46] transition-all duration-200"
                  placeholder="Enter your password"
                />
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={loading}
              className="w-full"
            >
              Sign In
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
