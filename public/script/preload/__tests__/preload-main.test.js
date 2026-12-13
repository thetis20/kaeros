let capturedApi;

jest.mock('electron', () => ({
    contextBridge: {
        exposeInMainWorld: jest.fn((_, api) => {
            capturedApi = api;
        }),
    },
    ipcRenderer: {
        on: jest.fn(),
        send: jest.fn(),
        invoke: jest.fn(),
    },
    webUtils: {
        getPathForFile: jest.fn(),
    },
}));

describe('preload-main sessionStop', () => {
    beforeEach(() => {
        jest.resetModules();
        capturedApi = undefined;
    });

    it('sends the session-stop channel with no arguments', () => {
        require('../preload-main.js');
        const {ipcRenderer} = require('electron');

        expect(capturedApi.sessionStop).toEqual(expect.any(Function));

        capturedApi.sessionStop();

        expect(ipcRenderer.send).toHaveBeenCalledWith('session-stop');
    });
});

describe('preload-main media check IPC methods', () => {
    beforeEach(() => {
        jest.resetModules();
        capturedApi = undefined;
    });

    it('invokes media-check-workflow with the workflowId', () => {
        require('../preload-main.js');
        const {ipcRenderer} = require('electron');

        expect(capturedApi.mediaCheckWorkflow).toEqual(expect.any(Function));

        capturedApi.mediaCheckWorkflow('wf1');

        expect(ipcRenderer.invoke).toHaveBeenCalledWith('media-check-workflow', 'wf1');
    });

    it('invokes media-check-paths with the items', () => {
        require('../preload-main.js');
        const {ipcRenderer} = require('electron');
        const items = [{id: '1', src: '/tmp/a'}];

        expect(capturedApi.mediaCheckPaths).toEqual(expect.any(Function));

        capturedApi.mediaCheckPaths(items);

        expect(ipcRenderer.invoke).toHaveBeenCalledWith('media-check-paths', items);
    });
});

describe('preload-main data export/import IPC methods', () => {
    beforeEach(() => {
        jest.resetModules();
        capturedApi = undefined;
    });

    it('invokes data-export-options with no argument', () => {
        require('../preload-main.js');
        const {ipcRenderer} = require('electron');

        capturedApi.dataExportOptions();

        expect(ipcRenderer.invoke).toHaveBeenCalledWith('data-export-options');
    });

    it('invokes data-export with the selection', () => {
        require('../preload-main.js');
        const {ipcRenderer} = require('electron');
        const selection = {items: ['meteo'], sessionIds: ['wf1']};

        capturedApi.dataExport(selection);

        expect(ipcRenderer.invoke).toHaveBeenCalledWith('data-export', selection);
    });

    it('invokes data-import with no argument', () => {
        require('../preload-main.js');
        const {ipcRenderer} = require('electron');

        capturedApi.dataImport();

        expect(ipcRenderer.invoke).toHaveBeenCalledWith('data-import');
    });

    it('no longer exposes the legacy import/export methods', () => {
        require('../preload-main.js');

        for (const name of ['workflowExport', 'workflowImport', 'historicalDataImport', 'trackImportCsv']) {
            expect(capturedApi[name]).toBeUndefined();
        }
    });
});

describe('preload-main appUninstall', () => {
    beforeEach(() => {
        jest.resetModules();
        capturedApi = undefined;
    });

    it('invokes app-uninstall with no argument', () => {
        require('../preload-main.js');
        const {ipcRenderer} = require('electron');

        capturedApi.appUninstall();

        expect(ipcRenderer.invoke).toHaveBeenCalledWith('app-uninstall');
    });
});

describe('preload-main historical entries', () => {
    beforeEach(() => {
        jest.resetModules();
        capturedApi = undefined;
    });

    it('invokes historical-entries-fetch with the date', () => {
        require('../preload-main.js');
        const {ipcRenderer} = require('electron');

        capturedApi.historicalEntriesFetch('2000-01-01');

        expect(ipcRenderer.invoke).toHaveBeenCalledWith('historical-entries-fetch', '2000-01-01');
    });

    it('invokes historical-entries-save with the payload', () => {
        require('../preload-main.js');
        const {ipcRenderer} = require('electron');
        const payload = {date: '2000-01-01', category: 'hits', value: null};

        capturedApi.historicalEntriesSave(payload);

        expect(ipcRenderer.invoke).toHaveBeenCalledWith('historical-entries-save', payload);
    });
});
