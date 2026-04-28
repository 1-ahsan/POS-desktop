// Simple Navigation Shortcut Engine
export class ShortcutEngine {
  constructor() {
    this.shortcuts = new Map();
  }

  init(shortcuts) {
    this.shortcuts.clear();
    shortcuts.forEach(shortcut => {
      if (shortcut.keybinding) {
        this.shortcuts.set(shortcut.keybinding, shortcut.route);
      }
    });
  }

  parseKeyEvent(event) {
    const parts = [];
    
    if (event.ctrlKey || event.metaKey) parts.push('Ctrl');
    if (event.shiftKey) parts.push('Shift');
    if (event.altKey) parts.push('Alt');
    
    let key = event.key;
    
    if (key === ' ') key = 'Space';
    else if (key === ',') key = ',';
    else if (key.length === 1) key = key.toUpperCase();
    else if (key.startsWith('F') && !isNaN(key.slice(1))) key = key;
    else if (['Control', 'Shift', 'Alt', 'Meta'].includes(key)) return null;
    else return null;
    
    parts.push(key);
    return parts.join('+');
  }

  shouldIgnoreEvent(event) {
    const target = event.target;
    const tagName = target.tagName.toLowerCase();
    return tagName === 'input' || tagName === 'textarea' || target.isContentEditable;
  }

  handleKeyDown(event, navigate) {
    if (this.shouldIgnoreEvent(event)) return;

    const combo = this.parseKeyEvent(event);
    if (!combo) return;

    const route = this.shortcuts.get(combo);
    if (route) {
      event.preventDefault();
      navigate(route);
    }
  }
}

export const shortcutEngine = new ShortcutEngine();
