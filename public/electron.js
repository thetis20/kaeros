const { app, BrowserWindow, ipcMain } = require('electron');
const MainWindow = require('./script/window/MainWindow')
const {migrateHistoricalEventsUseCase, adoptExternalMediaUseCase} = require('./script/infrastructure/useCase.js')

const mainWindow = new MainWindow()

// Create window when Electron is ready
app.whenReady().then(() => {
  try {
    migrateHistoricalEventsUseCase.execute();
  } catch (error) {
    console.error('Historical events migration failed:', error);
  }
  adoptExternalMediaUseCase.execute().catch(console.error);
  mainWindow.open();
});

// Quit when all windows are closed except on macOS
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// On macOS re-create window when dock icon is clicked
app.on('activate', () => {
  mainWindow.reload()
});