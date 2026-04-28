import React, { useState, useEffect } from 'react';
import { 
  Database, Download, Upload, Trash2, RefreshCw, 
  HardDrive, Clock, FileText, AlertCircle, CheckCircle2,
  Archive, FolderOpen, Save, RotateCcw, X
} from 'lucide-react';
import Button from '../common/Button';
import Modal from '../common/Modal';
import Loading from '../common/Loading';

export default function BackupRestorePage() {
  const [metadata, setMetadata] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [showBackupModal, setShowBackupModal] = useState(false);
  const [showRestoreModal, setShowRestoreModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedBackup, setSelectedBackup] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('info');
  const [progress, setProgress] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');

  useEffect(() => {
    loadMetadata();
  }, []);

  const loadMetadata = async () => {
    setLoading(true);
    try {
      const data = await window.electronAPI.backupGetMetadata();
      setMetadata(data);
    } catch (error) {
      console.error('Failed to load backup metadata:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateBackup = async (category) => {
    setProcessing(true);
    setMessage('');
    setMessageType('info');
    setProgress(0);
    
    try {
      setMessage('📦 Preparing backup...');
      setProgress(20);
      
      await new Promise(resolve => setTimeout(resolve, 300));
      setMessage('💾 Reading database...');
      setProgress(40);
      
      const result = await window.electronAPI.backupCreate(category);
      setProgress(80);
      
      if (result.success) {
        setProgress(100);
        setMessage(`✅ Backup created successfully! ${result.recordCount} records backed up.`);
        setMessageType('success');
        await loadMetadata();
        setTimeout(() => {
          setShowBackupModal(false);
          setProgress(0);
        }, 2000);
      }
    } catch (error) {
      setMessage(`❌ Error creating backup: ${error.message}`);
      setMessageType('error');
      setProgress(0);
    } finally {
      setTimeout(() => setProcessing(false), 500);
    }
  };

  const handleOpenRestoreModal = (category) => {
    setSelectedCategory(category);
    setSelectedBackup(null);
    setShowRestoreModal(true);
    setMessage('');
  };

  const handleRestoreBackup = async () => {
    if (!selectedCategory || !selectedBackup) return;
    
    setProcessing(true);
    setMessage('');
    setMessageType('info');
    setProgress(0);
    
    try {
      setMessage('📂 Reading backup file...');
      setProgress(15);
      
      await new Promise(resolve => setTimeout(resolve, 300));
      setMessage('🔄 Starting transaction...');
      setProgress(30);
      
      await new Promise(resolve => setTimeout(resolve, 300));
      setMessage('🗑️ Clearing old data...');
      setProgress(50);
      
      await new Promise(resolve => setTimeout(resolve, 300));
      setMessage('💾 Restoring records...');
      setProgress(70);
      
      const result = await window.electronAPI.backupRestore(selectedCategory, selectedBackup.id);
      setProgress(90);
      
      if (result.success) {
        setProgress(100);
        setMessage(`✅ Restored ${result.recordsRestored} records successfully! Reloading...`);
        setMessageType('success');
        setTimeout(() => {
          window.location.reload();
        }, 2000);
      }
    } catch (error) {
      setMessage(`❌ Error restoring backup: ${error.message}`);
      setMessageType('error');
      setProgress(0);
      setProcessing(false);
    }
  };

  const handleDeleteBackup = async () => {
    if (!selectedCategory || !selectedBackup) return;
    
    setProcessing(true);
    setMessage('');
    try {
      const result = await window.electronAPI.backupDelete(selectedCategory, selectedBackup.id);
      if (result.success) {
        setMessage('✅ Backup deleted successfully!');
        await loadMetadata();
        setShowDeleteModal(false);
        setSelectedBackup(null);
      }
    } catch (error) {
      setMessage(`❌ Error deleting backup: ${error.message}`);
    } finally {
      setProcessing(false);
    }
  };

  const handleExportBackup = async (category, backup) => {
    setProcessing(true);
    try {
      const result = await window.electronAPI.backupExport(category, backup.id);
      if (result.success && !result.canceled) {
        alert(`Backup exported successfully to:\n${result.filePath}`);
      }
    } catch (error) {
      alert(`Error exporting backup: ${error.message}`);
    } finally {
      setProcessing(false);
    }
  };

  const handleImportBackup = async (category) => {
    setProcessing(true);
    try {
      const result = await window.electronAPI.backupImport(category);
      if (result.success && !result.canceled) {
        alert('Backup imported successfully!');
        await loadMetadata();
      }
    } catch (error) {
      alert(`Error importing backup: ${error.message}`);
    } finally {
      setProcessing(false);
    }
  };

  const formatBytes = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  };

  const formatDate = (timestamp) => {
    return new Date(timestamp).toLocaleString();
  };

  const getFilteredCategories = () => {
    if (!metadata) return [];
    
    let filtered = Object.entries(metadata);
    
    if (searchTerm) {
      filtered = filtered.filter(([key, data]) => 
        data.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        data.description?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }
    
    if (filterStatus === 'with-backup') {
      filtered = filtered.filter(([key, data]) => data.hasBackup);
    } else if (filterStatus === 'without-backup') {
      filtered = filtered.filter(([key, data]) => !data.hasBackup);
    }
    
    return filtered;
  };

  const getMessageColor = () => {
    switch (messageType) {
      case 'success': return 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-900 dark:text-emerald-100 border border-emerald-200 dark:border-emerald-800';
      case 'error': return 'bg-red-50 dark:bg-red-900/20 text-red-900 dark:text-red-100 border border-red-200 dark:border-red-800';
      case 'warning': return 'bg-yellow-50 dark:bg-yellow-900/20 text-yellow-900 dark:text-yellow-100 border border-yellow-200 dark:border-yellow-800';
      default: return 'bg-blue-50 dark:bg-blue-900/20 text-blue-900 dark:text-blue-100 border border-blue-200 dark:border-blue-800';
    }
  };

  if (loading) {
    return <Loading />;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#3a3a3c] dark:text-white flex items-center gap-3">
            <Database className="w-7 h-7" />
            Backup & Restore
          </h1>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
            Manage backups for all data categories
          </p>
        </div>
        <Button onClick={loadMetadata} icon={RefreshCw} variant="secondary">
          Refresh
        </Button>
      </div>

      {message && (
        <div className={`p-4 rounded-lg ${getMessageColor()} transition-all duration-300`}>
          <div className="flex items-center gap-2">
            <span className="text-lg">{message}</span>
            {progress > 0 && progress < 100 && (
              <div className="flex-1 ml-4">
                <div className="h-2 bg-white/30 dark:bg-black/30 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-current transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="bg-[#fefefe] dark:bg-[#111113] rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-4 mb-6">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1">
            <div className="relative">
              <input
                type="text"
                placeholder="Search categories..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-[#18181b] text-[#3a3a3c] dark:text-white focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
              />
              <svg className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setFilterStatus('all')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                filterStatus === 'all'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
              }`}
            >
              All ({Object.keys(metadata).length})
            </button>
            <button
              onClick={() => setFilterStatus('with-backup')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                filterStatus === 'with-backup'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
              }`}
            >
              With Backup ({Object.values(metadata).filter(d => d.hasBackup).length})
            </button>
            <button
              onClick={() => setFilterStatus('without-backup')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                filterStatus === 'without-backup'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
              }`}
            >
              No Backup ({Object.values(metadata).filter(d => !d.hasBackup).length})
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {getFilteredCategories().map(([category, data]) => (
          <div
            key={category}
            className="bg-[#fefefe] dark:bg-[#111113] rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-5 hover:shadow-lg hover:border-emerald-500 dark:hover:border-emerald-600 transition-all duration-300 transform hover:-translate-y-1"
          >
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3 flex-1">
                <div className={`p-2 rounded-lg ${data.hasBackup ? 'bg-emerald-100 dark:bg-emerald-900/30' : 'bg-gray-100 dark:bg-gray-800'}`}>
                  {data.hasBackup ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-gray-400" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-[#3a3a3c] dark:text-white text-base mb-1">{data.name}</h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                    {data.description || 'No description'}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    {data.versions.length} version{data.versions.length !== 1 ? 's' : ''}
                  </p>
                </div>
              </div>
            </div>

            {data.hasBackup && (
              <div className="space-y-2 mb-4 text-sm">
                <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
                  <Clock className="w-4 h-4" />
                  <span className="text-xs">{formatDate(data.lastBackup)}</span>
                </div>
                <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
                  <HardDrive className="w-4 h-4" />
                  <span className="text-xs">{formatBytes(data.totalSize)}</span>
                </div>
                <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
                  <FileText className="w-4 h-4" />
                  <span className="text-xs">{data.versions[0].recordCount} records</span>
                </div>
              </div>
            )}

            {!data.hasBackup && (
              <div className="mb-4 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <p className="text-xs text-gray-500 dark:text-gray-400 text-center">
                  No backup available
                </p>
              </div>
            )}

            <div className="flex gap-2">
              <Button
                onClick={() => {
                  setSelectedCategory(category);
                  setShowBackupModal(true);
                  setMessage('');
                }}
                icon={Save}
                size="sm"
                className="flex-1"
                disabled={processing}
              >
                Backup
              </Button>
              {data.hasBackup && (
                <Button
                  onClick={() => handleOpenRestoreModal(category)}
                  icon={RotateCcw}
                  size="sm"
                  variant="secondary"
                  className="flex-1"
                  disabled={processing}
                >
                  Restore
                </Button>
              )}
            </div>

            {data.hasBackup && (
              <div className="mt-3 flex gap-2">
                <Button
                  onClick={() => handleImportBackup(category)}
                  icon={Upload}
                  size="sm"
                  variant="secondary"
                  className="flex-1"
                  disabled={processing}
                >
                  Import
                </Button>
                <Button
                  onClick={() => handleExportBackup(category, data.versions[0])}
                  icon={Download}
                  size="sm"
                  variant="secondary"
                  className="flex-1"
                  disabled={processing}
                >
                  Export
                </Button>
              </div>
            )}
          </div>
        ))}
      </div>

      <Modal
        isOpen={showBackupModal}
        onClose={() => !processing && setShowBackupModal(false)}
        title="Create Backup"
        size="md"
      >
        <div className="space-y-4">
          {message && (
            <div className="p-3 rounded-lg bg-[#f0f0f1] dark:bg-[#27272a] text-[#3a3a3c] dark:text-white text-sm">
              {message}
            </div>
          )}

          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
            <p className="text-sm text-blue-900 dark:text-blue-100">
              <strong>Creating backup for:</strong> {metadata?.[selectedCategory]?.name}
            </p>
            <p className="text-xs text-blue-700 dark:text-blue-300 mt-2">
              This will create a new backup version. Previous backups will be preserved.
            </p>
          </div>

          <div className="flex gap-3 pt-4">
            <Button
              onClick={() => setShowBackupModal(false)}
              variant="secondary"
              className="flex-1"
              disabled={processing}
            >
              Cancel
            </Button>
            <Button
              onClick={() => handleCreateBackup(selectedCategory)}
              icon={Save}
              className="flex-1"
              disabled={processing}
            >
              {processing ? 'Creating...' : 'Create Backup'}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={showRestoreModal}
        onClose={() => !processing && setShowRestoreModal(false)}
        title="Restore Backup"
        size="lg"
      >
        <div className="space-y-4">
          {message && (
            <div className="p-3 rounded-lg bg-[#f0f0f1] dark:bg-[#27272a] text-[#3a3a3c] dark:text-white text-sm">
              {message}
            </div>
          )}

          <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
            <p className="text-sm text-yellow-900 dark:text-yellow-100 font-semibold mb-2">
              ⚠️ Warning: This will replace all current data
            </p>
            <p className="text-xs text-yellow-700 dark:text-yellow-300">
              All existing {metadata?.[selectedCategory]?.name} data will be deleted and replaced with the backup version you select.
            </p>
          </div>

          <div>
            <h4 className="font-semibold text-[#3a3a3c] dark:text-white mb-3">
              Select Backup Version:
            </h4>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {metadata?.[selectedCategory]?.versions.map((backup, index) => (
                <div
                  key={`${backup.id}-${backup.timestamp}-${index}`}
                  onClick={() => setSelectedBackup(backup)}
                  className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                    selectedBackup?.filename === backup.filename
                      ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20'
                      : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3 flex-1">
                      <input
                        type="radio"
                        checked={selectedBackup?.filename === backup.filename}
                        onChange={() => setSelectedBackup(backup)}
                        className="w-4 h-4 text-emerald-600 focus:ring-emerald-500"
                        onClick={(e) => e.stopPropagation()}
                      />
                      <Archive className="w-5 h-5 text-gray-400" />
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-[#3a3a3c] dark:text-white text-sm">
                            {formatDate(backup.timestamp)}
                          </p>
                          {backup.isUploaded && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400">
                              <Upload className="w-3 h-3" />
                              Uploaded
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {backup.recordCount} records • {formatBytes(backup.size)}
                        </p>
                        {backup.isUploaded && backup.uploadedAt && (
                          <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                            📤 Uploaded: {formatDate(backup.uploadedAt)}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleExportBackup(selectedCategory, backup);
                        }}
                        icon={Download}
                        size="sm"
                        variant="secondary"
                        disabled={processing}
                      >
                        Export
                      </Button>
                      <Button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedBackup(backup);
                          setShowDeleteModal(true);
                        }}
                        icon={Trash2}
                        size="sm"
                        variant="danger"
                        disabled={processing}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
            <Button
              onClick={() => setShowRestoreModal(false)}
              variant="secondary"
              className="flex-1"
              disabled={processing}
            >
              Cancel
            </Button>
            <Button
              onClick={handleRestoreBackup}
              icon={RotateCcw}
              className="flex-1"
              disabled={!selectedBackup || processing}
            >
              {processing ? 'Restoring...' : 'Restore Selected'}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={showDeleteModal}
        onClose={() => !processing && setShowDeleteModal(false)}
        title="Delete Backup"
        size="sm"
      >
        <div className="space-y-4">
          {message && (
            <div className="p-3 rounded-lg bg-[#f0f0f1] dark:bg-[#27272a] text-[#3a3a3c] dark:text-white text-sm">
              {message}
            </div>
          )}

          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
            <p className="text-sm text-red-900 dark:text-red-100">
              Are you sure you want to delete this backup?
            </p>
            <p className="text-xs text-red-700 dark:text-red-300 mt-2">
              <strong>Created:</strong> {selectedBackup && formatDate(selectedBackup.timestamp)}
              <br />
              <strong>Records:</strong> {selectedBackup?.recordCount}
            </p>
          </div>

          <div className="flex gap-3 pt-2">
            <Button
              onClick={() => setShowDeleteModal(false)}
              variant="secondary"
              className="flex-1"
              disabled={processing}
            >
              Cancel
            </Button>
            <Button
              onClick={handleDeleteBackup}
              variant="danger"
              className="flex-1"
              disabled={processing}
            >
              {processing ? 'Deleting...' : 'Delete Backup'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
