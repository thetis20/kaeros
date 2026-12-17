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

    it('invokes number-one-run-save with the payload', () => {
        require('../preload-main.js');
        const {ipcRenderer} = require('electron');
        const payload = {date: '2000-01-03', editing: false, value: {artiste: 'A', titre: 'X', semaines: 2}};

        capturedApi.numberOneRunSave(payload);

        expect(ipcRenderer.invoke).toHaveBeenCalledWith('number-one-run-save', payload);
    });

    it('invokes number-one-runs-fetch without argument', () => {
        require('../preload-main.js');
        const {ipcRenderer} = require('electron');

        capturedApi.numberOneRunsFetch();

        expect(ipcRenderer.invoke).toHaveBeenCalledWith('number-one-runs-fetch');
    });
});

describe('preload-main dated events', () => {
    beforeEach(() => {
        jest.resetModules();
        capturedApi = undefined;
    });

    it.each([
        ['datedEventsForDate', 'dated-events-for-date', '2024-07-01'],
        ['datedEventsList', 'dated-events-list', {query: 'jo', page: 2}],
        ['datedEventSave', 'dated-events-save', {titre: 'JO', debut: '2024-07-26'}],
        ['datedEventRemove', 'dated-events-remove', 'abc'],
        ['historicalEntriesList', 'historical-entries-list', {category: 'meteo', year: 1991}],
    ])('%s invokes %s with its argument', (method, channel, argument) => {
        require('../preload-main.js');
        const {ipcRenderer} = require('electron');

        capturedApi[method](argument);

        expect(ipcRenderer.invoke).toHaveBeenCalledWith(channel, argument);
    });

    it('forwards dated-events-onchange to the document', () => {
        global.document = {dispatchEvent: jest.fn()};
        global.CustomEvent = class {
            constructor(type, init) {
                this.type = type;
                this.detail = init.detail;
            }
        };
        require('../preload-main.js');
        const {ipcRenderer} = require('electron');
        const registered = ipcRenderer.on.mock.calls.find(([name]) => name === 'dated-events-onchange');

        expect(registered).toBeDefined();
        registered[1]({}, undefined);
        expect(global.document.dispatchEvent).toHaveBeenCalledWith(expect.objectContaining({type: 'dated-events-onchange'}));
        delete global.document;
        delete global.CustomEvent;
    });
});
