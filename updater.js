const { autoUpdater } = require('electron-updater');
const { dialog, BrowserWindow } = require('electron');

// Configure logging
autoUpdater.logger = require('electron').app.isPackaged ? null : console;

// Disable auto download - we'll ask user first
autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = true;

let mainWindow = null;

function initAutoUpdater(window) {
  mainWindow = window;

  // Check for updates on startup (only in production)
  if (require('electron').app.isPackaged) {
    // Check after 3 seconds to let app fully load
    setTimeout(() => {
      autoUpdater.checkForUpdates().catch(err => {
        console.log('Update check failed:', err.message);
      });
    }, 3000);

    // Check for updates every 4 hours
    setInterval(() => {
      autoUpdater.checkForUpdates().catch(err => {
        console.log('Periodic update check failed:', err.message);
      });
    }, 4 * 60 * 60 * 1000);
  }
}

// Update available - ask user if they want to download
autoUpdater.on('update-available', (info) => {
  dialog.showMessageBox(mainWindow, {
    type: 'info',
    title: 'Update Available',
    message: `Version ${info.version} is available!`,
    detail: 'A new version is available. Would you like to download it now?',
    buttons: ['Download Now', 'Later'],
    defaultId: 0,
    cancelId: 1
  }).then(result => {
    if (result.response === 0) {
      autoUpdater.downloadUpdate();
      // Show progress notification
      if (mainWindow) {
        mainWindow.webContents.send('update-downloading', info.version);
      }
    }
  });
});

// No update available
autoUpdater.on('update-not-available', () => {
  console.log('App is up to date');
});

// Download progress
autoUpdater.on('download-progress', (progressObj) => {
  if (mainWindow) {
    mainWindow.webContents.send('update-progress', {
      percent: progressObj.percent,
      transferred: progressObj.transferred,
      total: progressObj.total
    });
  }
});

// Update downloaded - ask user to restart
autoUpdater.on('update-downloaded', (info) => {
  dialog.showMessageBox(mainWindow, {
    type: 'info',
    title: 'Update Ready',
    message: 'Update Downloaded!',
    detail: `Version ${info.version} has been downloaded. Restart the application to apply the update.`,
    buttons: ['Restart Now', 'Later'],
    defaultId: 0,
    cancelId: 1
  }).then(result => {
    if (result.response === 0) {
      autoUpdater.quitAndInstall(false, true);
    }
  });
});

// Error handling
autoUpdater.on('error', (err) => {
  console.error('Auto-updater error:', err.message);
});

// Manual check for updates (can be called from renderer)
function checkForUpdates() {
  return autoUpdater.checkForUpdates();
}

module.exports = {
  initAutoUpdater,
  checkForUpdates
};
