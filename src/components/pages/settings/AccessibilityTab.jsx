import { useState, useEffect } from 'react';
import { Keyboard, RotateCcw, Edit2 } from 'lucide-react';
import Button from '../../common/Button';
import Modal from '../../common/Modal';
import { useShortcuts } from '../../../contexts/ShortcutContext';

export default function AccessibilityTab() {
  const { reloadShortcuts } = useShortcuts();
  const [shortcuts, setShortcuts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  
  // Recording state
  const [showRecordModal, setShowRecordModal] = useState(false);
  const [editingShortcut, setEditingShortcut] = useState(null);
  const [recordedKey, setRecordedKey] = useState('');
  const [conflict, setConflict] = useState(null);

  useEffect(() => {
    loadShortcuts();
  }, []);

  const loadShortcuts = async () => {
    setLoading(true);
    try {
      const result = await window.electronAPI.shortcutsGetAll();
      if (result.success) {
        setShortcuts(result.data);
      }
    } catch (error) {
      setMessage('❌ Failed to load shortcuts');
    } finally {
      setLoading(false);
    }
  };

  const handleEditClick = (shortcut) => {
    setEditingShortcut(shortcut);
    setRecordedKey(shortcut.keybinding || '');
    setConflict(null);
    setShowRecordModal(true);
  };

  const handleRecordKey = (event) => {
    event.preventDefault();
    
    const parts = [];
    if (event.ctrlKey || event.metaKey) parts.push('Ctrl');
    if (event.shiftKey) parts.push('Shift');
    if (event.altKey) parts.push('Alt');
    
    let key = event.key;
    if (key === ' ') key = 'Space';
    else if (key === ',') key = ',';
    else if (key.length === 1) key = key.toUpperCase();
    else if (key.startsWith('F') && !isNaN(key.slice(1))) key = key;
    else if (['Control', 'Shift', 'Alt', 'Meta', 'Escape'].includes(key)) return;
    else return;
    
    parts.push(key);
    const combo = parts.join('+');
    setRecordedKey(combo);
    
    // Check conflict
    checkConflict(combo);
  };

  const checkConflict = async (combo) => {
    if (!editingShortcut) return;
    const result = await window.electronAPI.shortcutsCheckConflict(combo, editingShortcut.id);
    setConflict(result.hasConflict ? result.conflict : null);
  };

  const handleSave = async () => {
    if (!recordedKey || !editingShortcut) return;
    
    try {
      const result = await window.electronAPI.shortcutsUpdateKeybinding(editingShortcut.id, recordedKey);
      if (result.success) {
        setMessage('✅ Shortcut updated');
        setShowRecordModal(false);
        loadShortcuts();
        reloadShortcuts();
      } else {
        setMessage('❌ ' + result.error);
      }
    } catch (error) {
      setMessage('❌ Failed to update');
    }
  };

  const handleClear = async () => {
    if (!editingShortcut) return;
    
    try {
      await window.electronAPI.shortcutsClearKeybinding(editingShortcut.id);
      setMessage('✅ Shortcut cleared');
      setShowRecordModal(false);
      loadShortcuts();
      reloadShortcuts();
    } catch (error) {
      setMessage('❌ Failed to clear');
    }
  };

  const handleResetOne = async (id) => {
    try {
      await window.electronAPI.shortcutsResetToDefault(id);
      setMessage('✅ Reset to default');
      loadShortcuts();
      reloadShortcuts();
    } catch (error) {
      setMessage('❌ Failed to reset');
    }
  };

  const handleResetAll = async () => {
    if (!confirm('Reset all shortcuts to default?')) return;
    
    try {
      await window.electronAPI.shortcutsResetAll();
      setMessage('✅ All shortcuts reset');
      loadShortcuts();
      reloadShortcuts();
    } catch (error) {
      setMessage('❌ Failed to reset');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="w-8 h-8 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-[#f0f0f1] dark:bg-[#27272a] rounded-lg">
            <Keyboard className="w-5 h-5 text-[#636366] dark:text-[#a1a1aa]" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-[#3a3a3c] dark:text-white">Navigation Shortcuts</h3>
            <p className="text-sm text-gray-500">Quickly navigate between pages</p>
          </div>
        </div>
        <Button onClick={handleResetAll} variant="secondary" size="sm">
          <RotateCcw className="w-4 h-4 mr-1" />
          Reset All
        </Button>
      </div>

      {/* Message - Bigger notification */}
      {message && (
        <div className={`p-4 rounded-lg text-base font-medium flex items-center gap-3 ${
          message.includes('✅') 
            ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800' 
            : 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800'
        }`}>
          <span className="text-xl">{message.includes('✅') ? '✅' : '❌'}</span>
          <span>{message.replace('✅ ', '').replace('❌ ', '')}</span>
        </div>
      )}

      {/* Shortcuts List */}
      <div className="bg-white dark:bg-[#111113] rounded-lg border border-gray-200 dark:border-gray-700 divide-y divide-gray-200 dark:divide-gray-700">
        {shortcuts.map((shortcut) => (
          <div key={shortcut.id} className="flex items-center justify-between p-4 hover:bg-gray-50 dark:hover:bg-[#1f1f23]">
            <div>
              <p className="font-medium text-[#3a3a3c] dark:text-white">{shortcut.label}</p>
              <p className="text-xs text-gray-500">{shortcut.route}</p>
            </div>
            <div className="flex items-center gap-2">
              {/* Keybinding display */}
              <span className={`px-3 py-1.5 rounded text-sm font-mono ${
                shortcut.keybinding 
                  ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400' 
                  : 'bg-gray-100 dark:bg-gray-800 text-gray-400'
              }`}>
                {shortcut.keybinding || 'Not set'}
              </span>
              
              {/* Edit button */}
              <button
                onClick={() => handleEditClick(shortcut)}
                className="p-1.5 text-gray-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 rounded transition-colors"
                title="Edit shortcut"
              >
                <Edit2 className="w-4 h-4" />
              </button>
              
              {/* Reset button - only show if changed from default */}
              {shortcut.keybinding !== shortcut.defaultKey && (
                <button
                  onClick={() => handleResetOne(shortcut.id)}
                  className="p-1.5 text-gray-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/20 rounded transition-colors"
                  title="Reset to default"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Record Modal */}
      <Modal
        isOpen={showRecordModal}
        onClose={() => setShowRecordModal(false)}
        title="Edit Shortcut"
        size="sm"
      >
        <div className="space-y-4">
          {/* Current shortcut info - Green theme */}
          <div className="p-3 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-lg">
            <p className="text-sm text-emerald-800 dark:text-emerald-200">
              <strong>{editingShortcut?.label}</strong>
            </p>
            {editingShortcut?.defaultKey && (
              <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1">
                Default: <span className="font-mono">{editingShortcut.defaultKey}</span>
              </p>
            )}
          </div>

          {/* Instructions */}
          <div className="text-center">
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              👇 Click the box below, then press your shortcut keys
            </p>
            <p className="text-xs text-gray-500">
              Example: Hold <kbd className="px-1.5 py-0.5 bg-gray-200 dark:bg-gray-700 rounded text-xs">Ctrl</kbd> + <kbd className="px-1.5 py-0.5 bg-gray-200 dark:bg-gray-700 rounded text-xs">Shift</kbd> + any letter
            </p>
          </div>

          {/* Recording area */}
          <div
            tabIndex={0}
            onKeyDown={handleRecordKey}
            className="p-8 bg-[#f7f7f8] dark:bg-[#18181b] border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg text-center cursor-pointer focus:border-emerald-500 focus:bg-emerald-50 dark:focus:bg-emerald-900/10 focus:outline-none transition-all"
          >
            <Keyboard className={`w-8 h-8 mx-auto mb-2 ${recordedKey ? 'text-emerald-600' : 'text-gray-400'}`} />
            {recordedKey ? (
              <p className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">{recordedKey}</p>
            ) : (
              <p className="text-gray-400">Click here and press keys...</p>
            )}
          </div>

          {/* Conflict warning */}
          {conflict && (
            <div className="p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg">
              <p className="text-sm text-amber-700 dark:text-amber-400">
                ⚠️ This key is already used by: <strong>{conflict.label}</strong>
              </p>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex gap-2 pt-2">
            <Button onClick={() => setShowRecordModal(false)} variant="secondary" className="flex-1">
              Cancel
            </Button>
            <Button onClick={handleClear} variant="danger" className="flex-1">
              Remove Shortcut
            </Button>
            <Button onClick={handleSave} disabled={!recordedKey || conflict} className="flex-1">
              Save
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
