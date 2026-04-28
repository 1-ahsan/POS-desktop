import { createContext, useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { shortcutEngine } from '../utils/shortcutEngine';

const ShortcutContext = createContext();

export function ShortcutProvider({ children }) {
  const navigate = useNavigate();
  const [shortcuts, setShortcuts] = useState([]);

  useEffect(() => {
    loadShortcuts();
  }, []);

  const loadShortcuts = async () => {
    try {
      const result = await window.electronAPI.shortcutsGetAll();
      if (result.success) {
        setShortcuts(result.data);
        shortcutEngine.init(result.data);
      }
    } catch (error) {
      console.error('Failed to load shortcuts:', error);
    }
  };

  useEffect(() => {
    const handleKeyDown = (event) => {
      shortcutEngine.handleKeyDown(event, navigate);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navigate]);

  const reloadShortcuts = () => loadShortcuts();

  return (
    <ShortcutContext.Provider value={{ shortcuts, reloadShortcuts }}>
      {children}
    </ShortcutContext.Provider>
  );
}

export function useShortcuts() {
  const context = useContext(ShortcutContext);
  if (!context) {
    throw new Error('useShortcuts must be used within ShortcutProvider');
  }
  return context;
}
