const {contextBridge, ipcRenderer, webUtils} = require('electron')
const events = [
    'time-onchange',
    'dubbing-onchange',
    'playlist-onchange',
    'running-onchange',
    'track-onchange',
    'workflow-onchange',
    'step-onchange',
    'session-onchange',
    'tag-onchange',
    'theme-onchange',
    'historical-data-onchange',
    'dated-events-onchange'
]


function _dispatchEvent(key, value) {
    document.dispatchEvent(new CustomEvent(key, {detail: value,}))
}

for (const event of events) {
    ipcRenderer.on(event, (_event, value) => _dispatchEvent(event, value))
}

contextBridge.exposeInMainWorld('electronAPI', {
    mode: 'main',
    dubbingFetch: () => ipcRenderer.send('dubbing-fetch'),
    dubbingOpenCreate: () => ipcRenderer.send('dubbing-open-create'),
    dubbingOpen: () => ipcRenderer.send('dubbing-open'),
    dubbingOnChange: (status) => ipcRenderer.send('dubbing-onchange', status),
    timeOpen: (time) => ipcRenderer.send('time-open', time),
    timeFetch: () => ipcRenderer.send('time-fetch'),
    timeOnChange: (status) => ipcRenderer.send('time-onchange', status),
    playlistOpen: (value) => ipcRenderer.send('playlist-open', value),
    playlistFetch: () => ipcRenderer.send('playlist-fetch'),
    playlistPlay: (playlist) => ipcRenderer.send('playlist-play', playlist),
    playlistRemove: (id) => ipcRenderer.send('playlist-remove', id),
    trackFetch: () => ipcRenderer.send('track-fetch'),
    trackSave: (value) => {
        if (value.file !== undefined) {
            value.src = webUtils.getPathForFile(value.file)
            delete value.file
        }
        ipcRenderer.send('track-save', value)
    },
    trackRemove: (id) => ipcRenderer.send('track-remove', id),
    trackPlay: (id) => ipcRenderer.send('track-play', id),
    trackEnd: (id) => ipcRenderer.send('track-end', id),
    workflowFetch: () => ipcRenderer.send('workflow-fetch'),
    workflowRemove: (id) => ipcRenderer.send('workflow-remove', id),
    workflowSave: (value) => ipcRenderer.send('workflow-save', value),
    stepFetch: (workflowId) => ipcRenderer.send('step-fetch', workflowId),
    stepRemove: (workflowId, id) => ipcRenderer.send('step-remove', workflowId, id),
    dubbingCut: ({file, src, stepId, segments}) => ipcRenderer.invoke('dubbing-cut', {src: file ? webUtils.getPathForFile(file) : src, stepId, segments}),
    dubbingVideoInfo: ({file, src}) => ipcRenderer.invoke('dubbing-video-info', {src: file ? webUtils.getPathForFile(file) : src}),
    stepSave: ({workflowId, value, afterIndex}) => {
        if (value.file !== undefined) {
            value.src = webUtils.getPathForFile(value.file)
            delete value.file
        }
        if (value.revealFile !== undefined) {
            if (value.revealFile) {
                value.revealSrc = webUtils.getPathForFile(value.revealFile)
            }
            delete value.revealFile
        }
        ipcRenderer.send('step-save-main', {workflowId, value, afterIndex})
    },
    sessionFetch: () => ipcRenderer.send('session-fetch'),
    sessionPlay: (workflow) => ipcRenderer.send('session-play', workflow),
    sessionNext: () => ipcRenderer.send('session-next'),
    sessionPrevious: () => ipcRenderer.send('session-previous'),
    sessionToStep: (index) => ipcRenderer.send('session-toStep', index),
    sessionStop: () => ipcRenderer.send('session-stop'),
    trackChange: (changes) => ipcRenderer.send('track-change', changes),
    tagFetch: () => ipcRenderer.send('tag-fetch'),
    tagCreate: (value) => ipcRenderer.send('tag-create', value),
    themeFetch: () => ipcRenderer.send('theme-fetch'),
    themeSave: (value) => {
        if (value.imageBackgroundFile !== undefined) {
            if (value.imageBackgroundFile) {
                value.imageBackground = webUtils.getPathForFile(value.imageBackgroundFile)
            }
            delete value.imageBackgroundFile
        }
        if (value.dubbingBackgroundFile !== undefined) {
            if (value.dubbingBackgroundFile) {
                value.dubbingBackground = webUtils.getPathForFile(value.dubbingBackgroundFile)
            }
            delete value.dubbingBackgroundFile
        }
        ipcRenderer.send('theme-save', value)
    },
    themeRemove: (id) => ipcRenderer.send('theme-remove', id),
    mediaCheckWorkflow: (workflowId) => ipcRenderer.invoke('media-check-workflow', workflowId),
    dataExportOptions: () => ipcRenderer.invoke('data-export-options'),
    dataExport: (selection) => ipcRenderer.invoke('data-export', selection),
    dataImport: () => ipcRenderer.invoke('data-import'),
    appUninstall: () => ipcRenderer.invoke('app-uninstall'),
    historicalDataStatus: () => ipcRenderer.invoke('historical-data-status'),
    historicalDayFetch: (date) => ipcRenderer.invoke('historical-day-fetch', date),
    historicalEntriesFetch: (date) => ipcRenderer.invoke('historical-entries-fetch', date),
    historicalEntriesSave: (payload) => ipcRenderer.invoke('historical-entries-save', payload),
    numberOneRunSave: (payload) => ipcRenderer.invoke('number-one-run-save', payload),
    numberOneRunsFetch: () => ipcRenderer.invoke('number-one-runs-fetch'),
    historicalEntriesList: (params) => ipcRenderer.invoke('historical-entries-list', params),
    datedEventsForDate: (date) => ipcRenderer.invoke('dated-events-for-date', date),
    datedEventsList: (params) => ipcRenderer.invoke('dated-events-list', params),
    datedEventSave: (event) => ipcRenderer.invoke('dated-events-save', event),
    datedEventRemove: (id) => ipcRenderer.invoke('dated-events-remove', id),
})
