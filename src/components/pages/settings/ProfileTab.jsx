import React, { useState } from 'react';
import { useAuth } from '../../../contexts/AuthContext';
import Button from '../../common/Button';
import Input from '../../common/Input';
import { User, Lock } from 'lucide-react';

export default function ProfileTab() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [passwordForm, setPasswordForm] = useState({
    oldPassword: '',
    newPassword: '',
    confirmPassword: ''
  });

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    if (!passwordForm.oldPassword || !passwordForm.newPassword || !passwordForm.confirmPassword) {
      setMessage('❌ All fields are required');
      setLoading(false);
      return;
    }

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setMessage('❌ New passwords do not match');
      setLoading(false);
      return;
    }

    if (passwordForm.newPassword.length < 4) {
      setMessage('❌ Password must be at least 4 characters');
      setLoading(false);
      return;
    }

    try {
      await window.electronAPI.authChangePassword(
        user.id,
        passwordForm.oldPassword,
        passwordForm.newPassword
      );
      setMessage('✅ Password changed successfully!');
      setPasswordForm({ oldPassword: '', newPassword: '', confirmPassword: '' });
    } catch (error) {
      setMessage('❌ ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#fefefe] dark:bg-[#111113] rounded-lg border border-gray-200 dark:border-gray-700 p-6">
        <div className="flex items-center gap-4 mb-6">
          <div className="w-20 h-20 bg-emerald-100 dark:bg-emerald-900/30 rounded-full flex items-center justify-center">
            <User className="w-10 h-10 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-[#3a3a3c] dark:text-white">{user?.username}</h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">Administrator</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 pt-4 border-t border-gray-200 dark:border-gray-700">
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400">Username</p>
            <p className="font-medium text-[#3a3a3c] dark:text-white">{user?.username}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400">Role</p>
            <p className="font-medium text-[#3a3a3c] dark:text-white capitalize">{user?.role}</p>
          </div>
        </div>
      </div>

      <div className="bg-[#fefefe] dark:bg-[#111113] rounded-lg border border-gray-200 dark:border-gray-700 p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 bg-[#f0f0f1] dark:bg-[#27272a] rounded-lg">
            <Lock className="w-5 h-5 text-[#636366] dark:text-[#a1a1aa]" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-[#3a3a3c] dark:text-white">Change Password</h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">Update your account password</p>
          </div>
        </div>

        <form onSubmit={handlePasswordChange} className="space-y-4">
          {message && (
            <div className="p-3 rounded-lg text-sm bg-[#f0f0f1] dark:bg-[#27272a] text-[#3a3a3c] dark:text-[#a1a1aa]">
              {message}
            </div>
          )}

          <Input
            label="Current Password"
            type="password"
            value={passwordForm.oldPassword}
            onChange={(e) => setPasswordForm({ ...passwordForm, oldPassword: e.target.value })}
            placeholder="Enter current password"
            required
            disabled={loading}
          />

          <Input
            label="New Password"
            type="password"
            value={passwordForm.newPassword}
            onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
            placeholder="Enter new password"
            required
            disabled={loading}
          />

          <Input
            label="Confirm New Password"
            type="password"
            value={passwordForm.confirmPassword}
            onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
            placeholder="Confirm new password"
            required
            disabled={loading}
          />

          <div className="flex justify-end pt-4 border-t border-gray-200 dark:border-gray-700">
            <Button type="submit" disabled={loading}>
              {loading ? 'Changing...' : 'Change Password'}
            </Button>
          </div>
        </form>
      </div>

      <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
        <p className="text-sm text-blue-900 dark:text-blue-100">
          <strong>Security Tips:</strong>
        </p>
        <ul className="text-xs text-blue-700 dark:text-blue-300 mt-2 space-y-1 list-disc list-inside">
          <li>Use a strong password with at least 8 characters</li>
          <li>Include numbers, letters, and special characters</li>
          <li>Don't share your password with anyone</li>
          <li>Change your password regularly</li>
        </ul>
      </div>
    </div>
  );
}
