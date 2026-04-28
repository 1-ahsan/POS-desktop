import React, { useState, useEffect } from 'react';
import Button from '../../common/Button';
import Input from '../../common/Input';
import Modal from '../../common/Modal';
import { UserPlus, Edit2, Trash2 } from 'lucide-react';

export default function AdminManagementTab() {
  const [admins, setAdmins] = useState([]);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [showDeleteAdminModal, setShowDeleteAdminModal] = useState(false);
  const [adminToDelete, setAdminToDelete] = useState(null);
  const [editingAdmin, setEditingAdmin] = useState(null);
  const [adminForm, setAdminForm] = useState({ username: '', password: '', confirmPassword: '' });
  const [adminMessage, setAdminMessage] = useState('');

  useEffect(() => {
    loadAdmins();
  }, []);

  const loadAdmins = async () => {
    try {
      const data = await window.electronAPI.adminsGetAll();
      setAdmins(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Failed to load admins:', error);
    }
  };

  const handleAddAdmin = () => {
    setEditingAdmin(null);
    setAdminForm({ username: '', password: '', confirmPassword: '' });
    setAdminMessage('');
    setShowAdminModal(true);
  };

  const handleEditAdmin = (admin) => {
    setEditingAdmin(admin);
    setAdminForm({ username: admin.username, password: '', confirmPassword: '' });
    setAdminMessage('');
    setShowAdminModal(true);
  };

  const handleDeleteAdminClick = (admin) => {
    setAdminToDelete(admin);
    setShowDeleteAdminModal(true);
  };

  const handleConfirmDeleteAdmin = async () => {
    if (!adminToDelete) return;
    
    try {
      await window.electronAPI.adminsDelete(adminToDelete.id);
      setShowDeleteAdminModal(false);
      setAdminToDelete(null);
      loadAdmins();
    } catch (error) {
      alert('Error deleting admin: ' + error.message);
    }
  };

  const handleSaveAdmin = async () => {
    setAdminMessage('');

    if (!adminForm.username.trim()) {
      setAdminMessage('❌ Username is required');
      return;
    }

    if (!editingAdmin && !adminForm.password) {
      setAdminMessage('❌ Password is required');
      return;
    }

    if (adminForm.password && adminForm.password !== adminForm.confirmPassword) {
      setAdminMessage('❌ Passwords do not match');
      return;
    }

    if (adminForm.password && adminForm.password.length < 4) {
      setAdminMessage('❌ Password must be at least 4 characters');
      return;
    }

    try {
      if (editingAdmin) {
        await window.electronAPI.adminsUpdate(editingAdmin.id, adminForm.username, adminForm.password || null);
      } else {
        await window.electronAPI.adminsCreate(adminForm.username, adminForm.password);
      }
      setShowAdminModal(false);
      loadAdmins();
    } catch (error) {
      setAdminMessage('❌ ' + error.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold text-[#3a3a3c] dark:text-white">Admin Accounts</h3>
          <p className="text-sm text-gray-600 dark:text-gray-400">Manage administrator accounts</p>
        </div>
        <Button onClick={handleAddAdmin} icon={UserPlus} size="sm">
          Add Admin
        </Button>
      </div>
      
      <div className="space-y-3">
        {admins.length === 0 ? (
          <p className="text-center text-gray-500 dark:text-gray-400 py-8">No admins found</p>
        ) : (
          admins.map((admin, index) => (
            <div key={admin.id} className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-700/50 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-[#f0f0f1] dark:bg-[#27272a] rounded-full flex items-center justify-center">
                  <span className="text-[#636366] dark:text-[#a1a1aa] font-bold text-lg">
                    {admin.username.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div>
                  <p className="font-semibold text-[#3a3a3c] dark:text-white">{admin.username}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {index === 0 ? 'Primary Admin' : 'Admin'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleEditAdmin(admin)}
                  className="p-2 hover:bg-gray-200 dark:hover:bg-[#27272a] text-[#636366] dark:text-[#a1a1aa] rounded-lg transition-colors"
                  title="Edit Admin"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                {admins.length > 1 && (
                  <button
                    onClick={() => handleDeleteAdminClick(admin)}
                    className="p-2 hover:bg-gray-200 dark:hover:bg-[#27272a] text-red-600 dark:text-red-400 rounded-lg transition-colors"
                    title="Delete Admin"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      <Modal
        isOpen={showAdminModal}
        onClose={() => setShowAdminModal(false)}
        title={editingAdmin ? 'Edit Admin' : 'Add New Admin'}
        size="md"
      >
        <div className="space-y-4">
          {adminMessage && (
            <div className="p-3 rounded-lg text-sm bg-[#f0f0f1] dark:bg-[#27272a] text-[#3a3a3c] dark:text-[#a1a1aa]">
              {adminMessage}
            </div>
          )}

          <Input
            label="Username"
            value={adminForm.username}
            onChange={(e) => setAdminForm({ ...adminForm, username: e.target.value })}
            placeholder="Enter username"
            required
          />

          <Input
            label={editingAdmin ? 'New Password (leave empty to keep current)' : 'Password'}
            type="password"
            value={adminForm.password}
            onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })}
            placeholder={editingAdmin ? 'Enter new password (optional)' : 'Enter password'}
            required={!editingAdmin}
          />

          <Input
            label="Confirm Password"
            type="password"
            value={adminForm.confirmPassword}
            onChange={(e) => setAdminForm({ ...adminForm, confirmPassword: e.target.value })}
            placeholder="Confirm password"
            required={!editingAdmin || adminForm.password}
          />

          <div className="flex gap-3 pt-4">
            <Button
              onClick={() => setShowAdminModal(false)}
              variant="secondary"
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSaveAdmin}
              className="flex-1"
            >
              {editingAdmin ? 'Update Admin' : 'Add Admin'}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={showDeleteAdminModal}
        onClose={() => setShowDeleteAdminModal(false)}
        title="⚠️ Delete Admin"
        size="sm"
      >
        <div className="space-y-4">
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
            <p className="text-sm text-red-900 dark:text-red-100">
              Are you sure you want to delete admin <strong>{adminToDelete?.username}</strong>? This action cannot be undone.
            </p>
          </div>

          <div className="flex gap-3 pt-2">
            <Button
              onClick={() => setShowDeleteAdminModal(false)}
              variant="secondary"
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              onClick={handleConfirmDeleteAdmin}
              variant="danger"
              className="flex-1"
            >
              Delete Admin
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
