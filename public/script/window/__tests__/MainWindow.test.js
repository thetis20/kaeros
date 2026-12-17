jest.mock('electron', () => ({
    app: {isPackaged: false, exit: jest.fn()},
    shell: {trashItem: jest.fn()},
    BrowserWindow: jest.fn(),
    dialog: {showSaveDialog: jest.fn(), showOpenDialog: jest.fn(), showMessageBox: jest.fn()},
    ipcMain: {
        addListener: jest.fn(),
        removeListener: jest.fn(),
        handle: jest.fn(),
        removeHandler: jest.fn(),
    },
}));

jest.mock('../../infrastructure/useCase.js', () => ({
    checkWorkflowMediaUseCase: {execute: jest.fn()},
    checkMediaFilesUseCase: {execute: jest.fn()},
    listWorkflowUseCase: {execute: jest.fn()},
    getExportOptionsUseCase: {execute: jest.fn()},
    exportDataUseCase: {execute: jest.fn()},
    importDataUseCase: {execute: jest.fn()},
    uninstallAppUseCase: {execute: jest.fn()},
    getHistoricalDayUseCase: {execute: jest.fn()},
    getHistoricalDataStatusUseCase: {execute: jest.fn()},
    getHistoricalEntriesUseCase: {execute: jest.fn()},
    saveHistoricalEntryUseCase: {execute: jest.fn()},
    saveNumberOneRunUseCase: {execute: jest.fn()},
    listNumberOneRunsUseCase: {execute: jest.fn()},
    listHistoricalEntriesUseCase: {execute: jest.fn()},
    getEventsForDateUseCase: {execute: jest.fn()},
    listDatedEventsUseCase: {execute: jest.fn()},
    saveDatedEventUseCase: {execute: jest.fn()},
    deleteDatedEventUseCase: {execute: jest.fn()},
    listTrackUseCase: {execute: jest.fn()},
    listTagUseCase: {execute: jest.fn()},
    listThemeUseCase: {execute: jest.fn()},
    saveThemeUseCase: {execute: jest.fn()},
    deleteThemeUseCase: {execute: jest.fn()},
    createWorkflowUseCase: {execute: jest.fn()},
    updateWorkflowUseCase: {execute: jest.fn()},
}));
jest.mock('../../application/entity/step/StepFactory.js', () => ({}));
jest.mock('../SessionWindow.js', () => jest.fn());

const {ipcMain} = require('electron');
const MainWindow = require('../MainWindow.js');

describe('MainWindow session-stop IPC channel', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('registers the session-stop channel with the bound sessionStop method on initHandle()', () => {
        const mw = new MainWindow();

        mw.initHandle();

        expect(ipcMain.addListener).toHaveBeenCalledWith('session-stop', mw.sessionStop);
    });

    it('closes the session window when sessionStop is invoked with an active session window', () => {
        const mw = new MainWindow();
        const close = jest.fn();
        mw.sessionWindow = {window: {close}};

        mw.sessionStop();

        expect(close).toHaveBeenCalledTimes(1);
    });

    it('is a silent no-op when sessionStop is invoked without a session window', () => {
        const mw = new MainWindow();
        mw.sessionWindow = null;

        expect(() => mw.sessionStop()).not.toThrow();
    });
});

describe('MainWindow media-check IPC channels', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('registers both media-check handlers on initHandle()', () => {
        const mw = new MainWindow();

        mw.initHandle();

        expect(ipcMain.handle).toHaveBeenCalledWith('media-check-workflow', expect.any(Function));
        expect(ipcMain.handle).toHaveBeenCalledWith('media-check-paths', expect.any(Function));
    });

    it('delegates media-check-workflow to checkWorkflowMediaUseCase.execute with the workflowId', () => {
        const {checkWorkflowMediaUseCase} = require('../../infrastructure/useCase.js');
        const mw = new MainWindow();

        mw.initHandle();

        const handler = ipcMain.handle.mock.calls.find(([channel]) => channel === 'media-check-workflow')[1];
        handler({}, 'wf1');

        expect(checkWorkflowMediaUseCase.execute).toHaveBeenCalledWith('wf1');
    });

    it('delegates media-check-paths to checkMediaFilesUseCase.execute with the items', () => {
        const {checkMediaFilesUseCase} = require('../../infrastructure/useCase.js');
        const mw = new MainWindow();
        const items = [{id: '1', src: '/tmp/a'}];

        mw.initHandle();

        const handler = ipcMain.handle.mock.calls.find(([channel]) => channel === 'media-check-paths')[1];
        handler({}, items);

        expect(checkMediaFilesUseCase.execute).toHaveBeenCalledWith(items);
    });

    it('removes both media-check handlers when the window is closed', () => {
        const {BrowserWindow} = require('electron');
        let closedCallback;
        BrowserWindow.mockImplementation(() => ({
            on: jest.fn((event, cb) => {
                if (event === 'closed') closedCallback = cb;
            }),
            loadURL: jest.fn(),
            webContents: {send: jest.fn()},
        }));
        const mw = new MainWindow();

        mw.open();
        closedCallback();

        expect(ipcMain.removeHandler).toHaveBeenCalledWith('media-check-workflow');
        expect(ipcMain.removeHandler).toHaveBeenCalledWith('media-check-paths');
    });
});

describe('MainWindow data export/import IPC channels', () => {
    const {dialog} = require('electron');
    const useCases = require('../../infrastructure/useCase.js');

    const handlerFor = (channel) => {
        const mw = new MainWindow();
        mw.window = {webContents: {send: jest.fn()}};
        mw.initHandle();
        return {mw, handler: ipcMain.handle.mock.calls.find(([c]) => c === channel)[1]};
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('registers the data handlers and no longer the legacy ones', () => {
        new MainWindow().initHandle();
        const channels = ipcMain.handle.mock.calls.map(([c]) => c);

        expect(channels).toEqual(expect.arrayContaining(['data-export-options', 'data-export', 'data-import', 'historical-data-status']));
        expect(channels).not.toContain('workflow-export');
        expect(channels).not.toContain('workflow-import');
        expect(channels).not.toContain('historical-data-import');
        expect(channels).not.toContain('track-import-csv');
    });

    it('data-export-options delegates to the use case', () => {
        useCases.getExportOptionsUseCase.execute.mockReturnValue('options');
        const {handler} = handlerFor('data-export-options');

        expect(handler({})).toBe('options');
    });

    it('data-export asks for a dated destination and delegates to the use case', async () => {
        dialog.showSaveDialog.mockResolvedValue({canceled: false, filePath: '/tmp/out.zip'});
        useCases.exportDataUseCase.execute.mockResolvedValue({ok: true, path: '/tmp/out.zip', missingTracks: 0});
        const {mw, handler} = handlerFor('data-export');
        const selection = {items: ['meteo'], sessionIds: ['wf1']};

        const result = await handler({}, selection);

        expect(dialog.showSaveDialog).toHaveBeenCalledWith(mw.window, {
            defaultPath: expect.stringMatching(/^kaeros-export-\d{4}-\d{2}-\d{2}\.zip$/),
            filters: [{name: 'Zip', extensions: ['zip']}],
        });
        expect(useCases.exportDataUseCase.execute).toHaveBeenCalledWith(selection, '/tmp/out.zip');
        expect(result).toEqual({ok: true, path: '/tmp/out.zip', missingTracks: 0});
    });

    it('data-export returns canceled when the dialog is dismissed', async () => {
        dialog.showSaveDialog.mockResolvedValue({canceled: true});
        const {handler} = handlerFor('data-export');

        expect(await handler({}, {items: []})).toEqual({ok: false, canceled: true});
        expect(useCases.exportDataUseCase.execute).not.toHaveBeenCalled();
    });

    it('data-import returns canceled when the dialog is dismissed', async () => {
        dialog.showOpenDialog.mockResolvedValue({canceled: true, filePaths: []});
        const {handler} = handlerFor('data-import');

        expect(await handler({})).toEqual({ok: false, canceled: true});
        expect(useCases.importDataUseCase.execute).not.toHaveBeenCalled();
    });

    it('data-import notifies every changed area on success', async () => {
        dialog.showOpenDialog.mockResolvedValue({canceled: false, filePaths: ['/tmp/in.zip']});
        const imported = {meteo: {debut: 'a', fin: 'b'}, tracks: {created: 1, updated: 0, missing: 0, invalid: 0}, sessions: 1};
        useCases.importDataUseCase.execute.mockResolvedValue({ok: true, imported});
        useCases.listWorkflowUseCase.execute.mockResolvedValue(['w']);
        useCases.listThemeUseCase.execute.mockResolvedValue(['th']);
        useCases.listTrackUseCase.execute.mockResolvedValue(['t']);
        useCases.listTagUseCase.execute.mockResolvedValue(['g']);
        const manifest = {format: 'kaeros-cetait-ici', version: 1};
        useCases.getHistoricalDataStatusUseCase.execute.mockReturnValue({imported: true, manifest});
        const {mw, handler} = handlerFor('data-import');

        const result = await handler({});

        expect(dialog.showOpenDialog).toHaveBeenCalledWith(mw.window, {
            properties: ['openFile'],
            filters: [{name: 'Kaeros', extensions: ['zip', 'csv']}],
        });
        expect(useCases.importDataUseCase.execute).toHaveBeenCalledWith('/tmp/in.zip');
        expect(result).toEqual({ok: true, imported});
        const send = mw.window.webContents.send;
        expect(send).toHaveBeenCalledWith('workflow-onchange', ['w']);
        expect(send).toHaveBeenCalledWith('theme-onchange', ['th']);
        expect(send).toHaveBeenCalledWith('track-onchange', ['t']);
        expect(send).toHaveBeenCalledWith('tag-onchange', ['g']);
        expect(send).toHaveBeenCalledWith('historical-data-onchange', manifest);
    });

    it('data-import notifies themes when only themes were imported', async () => {
        dialog.showOpenDialog.mockResolvedValue({canceled: false, filePaths: ['/tmp/in.zip']});
        useCases.importDataUseCase.execute.mockResolvedValue({ok: true, imported: {themes: {created: 1, updated: 0, invalid: 0}}});
        useCases.listThemeUseCase.execute.mockResolvedValue(['th']);
        const {mw, handler} = handlerFor('data-import');

        await handler({});

        expect(mw.window.webContents.send.mock.calls).toEqual([['theme-onchange', ['th']]]);
    });

    it('data-import only notifies the areas that were imported', async () => {
        dialog.showOpenDialog.mockResolvedValue({canceled: false, filePaths: ['/tmp/hits.csv']});
        useCases.importDataUseCase.execute.mockResolvedValue({ok: true, imported: {tracks: {created: 1, updated: 0, missing: 0, invalid: 0}}});
        useCases.listTrackUseCase.execute.mockResolvedValue(['t']);
        useCases.listTagUseCase.execute.mockResolvedValue(['g']);
        const {mw, handler} = handlerFor('data-import');

        await handler({});

        const channels = mw.window.webContents.send.mock.calls.map(([c]) => c);
        expect(channels).toEqual(['track-onchange', 'tag-onchange']);
    });

    it('data-import does not notify on failure', async () => {
        dialog.showOpenDialog.mockResolvedValue({canceled: false, filePaths: ['/tmp/in.zip']});
        useCases.importDataUseCase.execute.mockResolvedValue({ok: false, error: 'invalid'});
        const {mw, handler} = handlerFor('data-import');

        expect(await handler({})).toEqual({ok: false, error: 'invalid'});
        expect(mw.window.webContents.send).not.toHaveBeenCalled();
    });

    it('historical-data-status delegates to the use case', () => {
        useCases.getHistoricalDataStatusUseCase.execute.mockReturnValue({imported: false, manifest: null});
        const {handler} = handlerFor('historical-data-status');

        expect(handler({})).toEqual({imported: false, manifest: null});
    });

    it('removes the data handlers when the window is closed', () => {
        const {BrowserWindow} = require('electron');
        let closedCallback;
        BrowserWindow.mockImplementation(() => ({
            on: jest.fn((event, cb) => {
                if (event === 'closed') closedCallback = cb;
            }),
            loadURL: jest.fn(),
            webContents: {send: jest.fn()},
        }));

        new MainWindow().open();
        closedCallback();

        for (const channel of ['data-export-options', 'data-export', 'data-import', 'historical-data-status']) {
            expect(ipcMain.removeHandler).toHaveBeenCalledWith(channel);
        }
    });
});

describe('MainWindow app-uninstall IPC channel', () => {
    const {app, dialog} = require('electron');
    const useCases = require('../../infrastructure/useCase.js');

    const handlerFor = (channel) => {
        const mw = new MainWindow();
        mw.window = {webContents: {send: jest.fn()}};
        mw.closeSecondaryWindows = jest.fn().mockResolvedValue(undefined);
        mw.initHandle();
        return {mw, handler: ipcMain.handle.mock.calls.find(([c]) => c === channel)[1]};
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('registers the handler on initHandle()', () => {
        new MainWindow().initHandle();

        expect(ipcMain.handle).toHaveBeenCalledWith('app-uninstall', expect.any(Function));
    });

    it('returns canceled without running the use case when the user cancels', async () => {
        dialog.showMessageBox.mockResolvedValue({response: 0});
        const {mw, handler} = handlerFor('app-uninstall');

        expect(await handler({})).toEqual({ok: false, canceled: true});
        expect(dialog.showMessageBox).toHaveBeenCalledWith(mw.window, expect.objectContaining({
            type: 'warning',
            buttons: ['Annuler', 'Désinstaller'],
            defaultId: 0,
            cancelId: 0,
        }));
        expect(mw.closeSecondaryWindows).not.toHaveBeenCalled();
        expect(useCases.uninstallAppUseCase.execute).not.toHaveBeenCalled();
        expect(app.exit).not.toHaveBeenCalled();
    });

    it('runs the use case and quits the app once confirmed', async () => {
        dialog.showMessageBox.mockResolvedValue({response: 1});
        useCases.uninstallAppUseCase.execute.mockResolvedValue({ok: true, mode: 'mac-trash'});
        const {mw, handler} = handlerFor('app-uninstall');

        const result = await handler({});

        expect(mw.closeSecondaryWindows).toHaveBeenCalledTimes(1);
        expect(useCases.uninstallAppUseCase.execute).toHaveBeenCalledTimes(1);
        expect(result).toEqual({ok: true, mode: 'mac-trash'});
        expect(app.exit).not.toHaveBeenCalled();
        await new Promise((resolve) => setImmediate(resolve));
        expect(app.exit).toHaveBeenCalledWith(0);
    });

    it('does not quit when the use case fails', async () => {
        dialog.showMessageBox.mockResolvedValue({response: 1});
        useCases.uninstallAppUseCase.execute.mockResolvedValue({ok: false, error: 'boom'});
        const {handler} = handlerFor('app-uninstall');

        expect(await handler({})).toEqual({ok: false, error: 'boom'});
        await new Promise((resolve) => setImmediate(resolve));
        expect(app.exit).not.toHaveBeenCalled();
    });

    it('removes the handler when the window is closed', () => {
        const {BrowserWindow} = require('electron');
        let closedCallback;
        BrowserWindow.mockImplementation(() => ({
            on: jest.fn((event, cb) => {
                if (event === 'closed') closedCallback = cb;
            }),
            loadURL: jest.fn(),
            webContents: {send: jest.fn()},
        }));

        new MainWindow().open();
        closedCallback();

        expect(ipcMain.removeHandler).toHaveBeenCalledWith('app-uninstall');
    });
});

describe('MainWindow historical-day IPC channel', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('registers the historical-day-fetch handler and delegates to getHistoricalDayUseCase', () => {
        const {getHistoricalDayUseCase} = require('../../infrastructure/useCase.js');
        const mw = new MainWindow();

        mw.initHandle();

        expect(ipcMain.handle).toHaveBeenCalledWith('historical-day-fetch', expect.any(Function));
        const handler = ipcMain.handle.mock.calls.find(([channel]) => channel === 'historical-day-fetch')[1];
        handler({}, '1970-01-02');
        expect(getHistoricalDayUseCase.execute).toHaveBeenCalledWith('1970-01-02');
    });

    it('removes the handler when the window is closed', () => {
        const {BrowserWindow} = require('electron');
        let closedCallback;
        BrowserWindow.mockImplementation(() => ({
            on: jest.fn((event, cb) => {
                if (event === 'closed') closedCallback = cb;
            }),
            loadURL: jest.fn(),
            webContents: {send: jest.fn()},
        }));
        const mw = new MainWindow();

        mw.open();
        closedCallback();

        expect(ipcMain.removeHandler).toHaveBeenCalledWith('historical-day-fetch');
    });
});


describe('MainWindow historical-entries IPC channels', () => {
    const useCases = require('../../infrastructure/useCase.js');

    beforeEach(() => {
        jest.clearAllMocks();
    });

    const handlerFor = (channel) => {
        const mw = new MainWindow();
        mw.window = {webContents: {send: jest.fn()}};
        mw.initHandle();
        return {mw, handler: ipcMain.handle.mock.calls.find(([name]) => name === channel)[1]};
    };

    it('historical-entries-fetch delegates to the use case', () => {
        useCases.getHistoricalEntriesUseCase.execute.mockReturnValue({date: '2000-01-01'});
        const {handler} = handlerFor('historical-entries-fetch');

        expect(handler({}, '2000-01-01')).toEqual({date: '2000-01-01'});
        expect(useCases.getHistoricalEntriesUseCase.execute).toHaveBeenCalledWith('2000-01-01');
    });

    it('historical-entries-save saves, notifies the renderer and returns the manifest', () => {
        const manifest = {format: 'kaeros-cetait-ici'};
        const payload = {date: '2000-01-01', category: 'meteo', value: null};
        useCases.saveHistoricalEntryUseCase.execute.mockReturnValue(manifest);
        const {mw, handler} = handlerFor('historical-entries-save');

        expect(handler({}, payload)).toBe(manifest);
        expect(useCases.saveHistoricalEntryUseCase.execute).toHaveBeenCalledWith(payload);
        expect(mw.window.webContents.send).toHaveBeenCalledWith('historical-data-onchange', manifest);
    });

    it('historical-entries-save does not notify when validation fails', () => {
        useCases.saveHistoricalEntryUseCase.execute.mockImplementation(() => {
            throw new Error('Invalid tmin');
        });
        const {mw, handler} = handlerFor('historical-entries-save');

        expect(() => handler({}, {})).toThrow('Invalid tmin');
        expect(mw.window.webContents.send).not.toHaveBeenCalled();
    });

    it('number-one-run-save notifies the renderer with the manifest and returns the result', () => {
        const result = {manifest: {format: 'kaeros-cetait-ici'}};
        const payload = {date: '2000-01-03', value: null};
        useCases.saveNumberOneRunUseCase.execute.mockReturnValue(result);
        const {mw, handler} = handlerFor('number-one-run-save');

        expect(handler({}, payload)).toBe(result);
        expect(useCases.saveNumberOneRunUseCase.execute).toHaveBeenCalledWith(payload);
        expect(mw.window.webContents.send).toHaveBeenCalledWith('historical-data-onchange', result.manifest);
    });

    it('number-one-runs-fetch returns the runs', () => {
        const runs = [{date: '2000-01-03', artiste: 'A', titre: 'X', semaines: 1, trackId: null}];
        useCases.listNumberOneRunsUseCase.execute.mockReturnValue(runs);
        const {handler} = handlerFor('number-one-runs-fetch');

        expect(handler({})).toBe(runs);
    });

    it('number-one-run-save does not notify on a conflict', () => {
        const result = {conflict: {date: '2000-01-03', artiste: 'A', titre: 'X'}};
        useCases.saveNumberOneRunUseCase.execute.mockReturnValue(result);
        const {mw, handler} = handlerFor('number-one-run-save');

        expect(handler({}, {})).toBe(result);
        expect(mw.window.webContents.send).not.toHaveBeenCalled();
    });

    it('removes both handlers when the window is closed', () => {
        const {BrowserWindow} = require('electron');
        let closedCallback;
        BrowserWindow.mockImplementation(() => ({
            on: jest.fn((event, cb) => {
                if (event === 'closed') closedCallback = cb;
            }),
            loadURL: jest.fn(),
            webContents: {send: jest.fn()},
        }));

        new MainWindow().open();
        closedCallback();

        expect(ipcMain.removeHandler).toHaveBeenCalledWith('historical-entries-fetch');
        expect(ipcMain.removeHandler).toHaveBeenCalledWith('historical-entries-save');
        expect(ipcMain.removeHandler).toHaveBeenCalledWith('number-one-run-save');
        expect(ipcMain.removeHandler).toHaveBeenCalledWith('number-one-runs-fetch');
    });
});


describe('MainWindow dated events IPC channels', () => {
    const useCases = require('../../infrastructure/useCase.js');
    const {dialog} = require('electron');

    beforeEach(() => {
        jest.clearAllMocks();
    });

    const handlerFor = (channel) => {
        const mw = new MainWindow();
        mw.window = {webContents: {send: jest.fn()}};
        mw.initHandle();
        return {mw, handler: ipcMain.handle.mock.calls.find(([name]) => name === channel)[1]};
    };

    it('dated-events-for-date and dated-events-list delegate to their use cases', () => {
        useCases.getEventsForDateUseCase.execute.mockReturnValue({date: '2024-07-01'});
        useCases.listDatedEventsUseCase.execute.mockReturnValue({items: []});

        expect(handlerFor('dated-events-for-date').handler({}, '2024-07-01')).toEqual({date: '2024-07-01'});
        expect(useCases.getEventsForDateUseCase.execute).toHaveBeenCalledWith('2024-07-01');
        expect(handlerFor('dated-events-list').handler({}, {page: 2})).toEqual({items: []});
        expect(useCases.listDatedEventsUseCase.execute).toHaveBeenCalledWith({page: 2});
    });

    it('historical-entries-list delegates to the use case', () => {
        useCases.listHistoricalEntriesUseCase.execute.mockReturnValue({items: []});

        expect(handlerFor('historical-entries-list').handler({}, {category: 'meteo'})).toEqual({items: []});
        expect(useCases.listHistoricalEntriesUseCase.execute).toHaveBeenCalledWith({category: 'meteo'});
    });

    it('dated-events-save saves, notifies and returns the saved event', () => {
        const saved = {id: 'a'};
        useCases.saveDatedEventUseCase.execute.mockReturnValue(saved);
        const {mw, handler} = handlerFor('dated-events-save');

        expect(handler({}, {titre: 'x'})).toBe(saved);
        expect(useCases.saveDatedEventUseCase.execute).toHaveBeenCalledWith({titre: 'x'});
        expect(mw.window.webContents.send).toHaveBeenCalledWith('dated-events-onchange');
    });

    it('dated-events-save does not notify when validation fails', () => {
        useCases.saveDatedEventUseCase.execute.mockImplementation(() => {
            throw new Error('Invalid titre');
        });
        const {mw, handler} = handlerFor('dated-events-save');

        expect(() => handler({}, {})).toThrow('Invalid titre');
        expect(mw.window.webContents.send).not.toHaveBeenCalled();
    });

    it('dated-events-remove deletes and notifies', () => {
        useCases.deleteDatedEventUseCase.execute.mockReturnValue(true);
        const {mw, handler} = handlerFor('dated-events-remove');

        expect(handler({}, 'a')).toBe(true);
        expect(useCases.deleteDatedEventUseCase.execute).toHaveBeenCalledWith('a');
        expect(mw.window.webContents.send).toHaveBeenCalledWith('dated-events-onchange');
    });

    it('data-import notifies dated events when they were imported or merged', async () => {
        dialog.showOpenDialog.mockResolvedValue({canceled: false, filePaths: ['/tmp/in.zip']});
        useCases.importDataUseCase.execute.mockResolvedValue({ok: true, imported: {evenementsDates: {created: 2, updated: 0}}});
        const {mw, handler} = handlerFor('data-import');

        await handler({});

        expect(mw.window.webContents.send.mock.calls).toEqual([['dated-events-onchange', undefined]]);
    });

    it('removes the handlers when the window is closed', () => {
        const {BrowserWindow} = require('electron');
        let closedCallback;
        BrowserWindow.mockImplementation(() => ({
            on: jest.fn((event, cb) => {
                if (event === 'closed') closedCallback = cb;
            }),
            loadURL: jest.fn(),
            webContents: {send: jest.fn()},
        }));

        new MainWindow().open();
        closedCallback();

        for (const channel of ['historical-entries-list', 'dated-events-for-date', 'dated-events-list', 'dated-events-save', 'dated-events-remove']) {
            expect(ipcMain.removeHandler).toHaveBeenCalledWith(channel);
        }
    });
});


describe('MainWindow theme IPC channels', () => {
    let useCases;

    beforeEach(() => {
        jest.clearAllMocks();
        useCases = require('../../infrastructure/useCase.js');
    });

    function windowedMainWindow() {
        const mw = new MainWindow();
        mw.window = {webContents: {send: jest.fn()}};
        return mw;
    }

    it('registers the theme channels on initHandle()', () => {
        const mw = new MainWindow();

        mw.initHandle();

        expect(ipcMain.addListener).toHaveBeenCalledWith('theme-fetch', mw.themeFetch);
        expect(ipcMain.addListener).toHaveBeenCalledWith('theme-save', mw.themeSave);
        expect(ipcMain.addListener).toHaveBeenCalledWith('theme-remove', mw.themeRemove);
    });

    it('removes the theme listeners when the window is closed', () => {
        const {BrowserWindow} = require('electron');
        let closedCallback;
        BrowserWindow.mockImplementation(() => ({
            on: jest.fn((event, cb) => {
                if (event === 'closed') closedCallback = cb;
            }),
            loadURL: jest.fn(),
            webContents: {send: jest.fn()},
        }));
        const mw = new MainWindow();

        mw.open();
        closedCallback();

        expect(ipcMain.removeListener).toHaveBeenCalledWith('theme-fetch', mw.themeFetch);
        expect(ipcMain.removeListener).toHaveBeenCalledWith('theme-save', mw.themeSave);
        expect(ipcMain.removeListener).toHaveBeenCalledWith('theme-remove', mw.themeRemove);
    });

    it('theme-fetch broadcasts the full list', async () => {
        useCases.listThemeUseCase.execute.mockResolvedValue(['th']);
        const mw = windowedMainWindow();

        await mw.themeFetch();

        expect(mw.window.webContents.send).toHaveBeenCalledWith('theme-onchange', ['th']);
    });

    it('theme-save saves then broadcasts the list', async () => {
        useCases.listThemeUseCase.execute.mockResolvedValue(['th']);
        const mw = windowedMainWindow();
        const theme = {name: 'Noel'};

        await mw.themeSave({}, theme);

        expect(useCases.saveThemeUseCase.execute).toHaveBeenCalledWith(theme);
        expect(mw.window.webContents.send).toHaveBeenCalledWith('theme-onchange', ['th']);
    });

    it('theme-remove deletes then broadcasts the list', async () => {
        useCases.listThemeUseCase.execute.mockResolvedValue([]);
        const mw = windowedMainWindow();

        await mw.themeRemove({}, 'th1');

        expect(useCases.deleteThemeUseCase.execute).toHaveBeenCalledWith('th1');
        expect(mw.window.webContents.send).toHaveBeenCalledWith('theme-onchange', []);
    });

    it('workflowSave keeps themeId on creation', async () => {
        useCases.listWorkflowUseCase.execute.mockResolvedValue([]);
        const mw = windowedMainWindow();

        await mw.workflowSave({}, {id: 'w1', name: 'S', color: '#fff', themeId: 'th1'});

        expect(useCases.createWorkflowUseCase.execute).toHaveBeenCalledWith(expect.objectContaining({id: 'w1', themeId: 'th1'}));
    });

    it('workflowSave keeps themeId on update', async () => {
        useCases.listWorkflowUseCase.execute.mockResolvedValue([]);
        const mw = windowedMainWindow();
        const workflow = {id: 'w1', name: 'S', color: '#fff', themeId: 'th1', createdAt: new Date()};

        await mw.workflowSave({}, workflow);

        expect(useCases.updateWorkflowUseCase.execute).toHaveBeenCalledWith(expect.objectContaining({themeId: 'th1'}));
    });
});
