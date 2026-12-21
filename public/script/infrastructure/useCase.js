const fs = require('fs');
const path = require('path');
const {spawn} = require('child_process');
const {app, shell} = require('electron');

const ListTrackUseCase = require('../application/useCase/track/ListTrackUseCase.js');
const CreateTrackUseCase = require('../application/useCase/track/CreateTrackUseCase.js');
const UpdateTrackUseCase = require('../application/useCase/track/UpdateTrackUseCase.js');
const DeleteTrackUseCase = require('../application/useCase/track/DeleteTrackUseCase.js');
const ImportTracksCsvUseCase = require('../application/useCase/track/ImportTracksCsvUseCase.js');

const CreateWorkflowUseCase = require('../application/useCase/workflow/CreateWorkflowUseCase.js');
const UpdateWorkflowUseCase = require('../application/useCase/workflow/UpdateWorkflowUseCase.js');
const DeleteWorkflowUseCase = require('../application/useCase/workflow/DeleteWorkflowUseCase.js');
const ListWorkflowUseCase = require('../application/useCase/workflow/ListWorkflowUseCase.js');

const CreateStepUseCase = require('../application/useCase/step/CreateStepUseCase.js');
const UpdateStepUseCase = require('../application/useCase/step/UpdateStepUseCase.js');
const DeleteStepUseCase = require('../application/useCase/step/DeleteStepUseCase.js');
const ListStepByWorkflowUseCase = require('../application/useCase/step/ListStepByWorkflowUseCase.js');
const CutDubbingVideoUseCase = require('../application/useCase/step/CutDubbingVideoUseCase.js');
const GetDubbingVideoInfoUseCase = require('../application/useCase/step/GetDubbingVideoInfoUseCase.js');

const ListThemeUseCase = require('../application/useCase/theme/ListThemeUseCase.js');
const SaveThemeUseCase = require('../application/useCase/theme/SaveThemeUseCase.js');
const DeleteThemeUseCase = require('../application/useCase/theme/DeleteThemeUseCase.js');
const GetThemeUseCase = require('../application/useCase/theme/GetThemeUseCase.js');

const CreateSessionUseCase = require('../application/useCase/session/CreateSessionUseCase.js');

const ListTagUseCase = require('../application/useCase/tag/ListTagUseCase.js');
const CreateTagUseCase = require('../application/useCase/tag/CreateTagUseCase.js');
const CleanTagUseCase = require('../application/useCase/tag/CleanTagUseCase.js');

const CheckMediaFilesUseCase = require('../application/useCase/media/CheckMediaFilesUseCase.js');
const CheckWorkflowMediaUseCase = require('../application/useCase/media/CheckWorkflowMediaUseCase.js');

const ExportWorkflowUseCase = require('../application/useCase/workflow/ExportWorkflowUseCase.js');
const ImportWorkflowUseCase = require('../application/useCase/workflow/ImportWorkflowUseCase.js');

const GetExportOptionsUseCase = require('../application/useCase/data/GetExportOptionsUseCase.js');
const ExportDataUseCase = require('../application/useCase/data/ExportDataUseCase.js');
const ImportDataUseCase = require('../application/useCase/data/ImportDataUseCase.js');

const UninstallAppUseCase =require('../application/useCase/app/UninstallAppUseCase.js');

const GetHistoricalDayUseCase = require('../application/useCase/historicalDay/GetHistoricalDayUseCase.js');
const GetHistoricalEntriesUseCase = require('../application/useCase/historicalDay/GetHistoricalEntriesUseCase.js');
const SaveHistoricalEntryUseCase = require('../application/useCase/historicalDay/SaveHistoricalEntryUseCase.js');
const SaveNumberOneRunUseCase = require('../application/useCase/historicalDay/SaveNumberOneRunUseCase.js');
const GetHistoricalDataStatusUseCase = require('../application/useCase/historicalDay/GetHistoricalDataStatusUseCase.js');
const ImportHistoricalDataUseCase = require('../application/useCase/historicalDay/ImportHistoricalDataUseCase.js');
const ListNumberOneRunsUseCase = require('../application/useCase/historicalDay/ListNumberOneRunsUseCase.js');
const ListHistoricalEntriesUseCase = require('../application/useCase/historicalDay/ListHistoricalEntriesUseCase.js');

const GetEventsForDateUseCase = require('../application/useCase/datedEvent/GetEventsForDateUseCase.js');
const ListDatedEventsUseCase = require('../application/useCase/datedEvent/ListDatedEventsUseCase.js');
const SaveDatedEventUseCase = require('../application/useCase/datedEvent/SaveDatedEventUseCase.js');
const DeleteDatedEventUseCase = require('../application/useCase/datedEvent/DeleteDatedEventUseCase.js');
const MigrateHistoricalEventsUseCase = require('../application/useCase/datedEvent/MigrateHistoricalEventsUseCase.js');

const store = require('./repository/store.js');

const FfmpegVideoCutter = require('./video/FfmpegVideoCutter.js');
const FfmpegVideoProbe = require('./video/FfmpegVideoProbe.js');
const FsDubbingCutStorage = require('./video/FsDubbingCutStorage.js');
const FsWorkflowMediaStorage = require('./video/FsWorkflowMediaStorage.js');
const FsManagedMediaFiles = require('./video/FsManagedMediaFiles.js');
const RemoveUnusedMediaUseCase = require('../application/useCase/media/RemoveUnusedMediaUseCase.js');
const AdoptExternalMediaUseCase = require('../application/useCase/media/AdoptExternalMediaUseCase.js');
const SweepWorkflowMediaUseCase = require('../application/useCase/workflow/SweepWorkflowMediaUseCase.js');

const ArchiverZipWriter = require('./zip/ArchiverZipWriter.js');
const ExtractZipReader = require('./zip/ExtractZipReader.js');

const TrackStoreRespository = require('./repository/TrackStoreRepository.js');
const WorkflowStoreRespository = require('./repository/WorkflowStoreRepository.js');
const StepStoreRespository = require('./repository/StepStoreRepository.js');
const TagStoreRespository = require('./repository/TagStoreRepository.js');
const ThemeStoreRespository = require('./repository/ThemeStoreRepository.js');
const JsonHistoricalDayRepository = require('./repository/JsonHistoricalDayRepository.js');
const JsonDatedEventRepository = require('./repository/JsonDatedEventRepository.js');

const trackStoreRespository = new TrackStoreRespository();
const workflowStoreRespository = new WorkflowStoreRespository();
const stepStoreRespository = new StepStoreRespository();
const tagStoreRespository = new TagStoreRespository();
const themeStoreRespository = new ThemeStoreRespository();
const cetaitIciDir = path.join(app.getPath('userData'), 'cetait-ici');
const jsonHistoricalDayRepository = new JsonHistoricalDayRepository(cetaitIciDir);
const jsonDatedEventRepository = new JsonDatedEventRepository(cetaitIciDir);

const managedMediaFiles = new FsManagedMediaFiles(app.getPath('userData'), ['tracks', 'themes', 'media']);
const removeUnusedMediaUseCase = new RemoveUnusedMediaUseCase(
    themeStoreRespository,
    workflowStoreRespository,
    stepStoreRespository,
    trackStoreRespository,
    managedMediaFiles
);
const adoptExternalMediaUseCase = new AdoptExternalMediaUseCase(
    trackStoreRespository,
    workflowStoreRespository,
    stepStoreRespository,
    themeStoreRespository,
    managedMediaFiles
);

const listTagUseCase = new ListTagUseCase(tagStoreRespository);
const createTagUseCase = new CreateTagUseCase(tagStoreRespository);
const cleanTagUseCase = new CleanTagUseCase(tagStoreRespository, trackStoreRespository);

const listTrackUseCase = new ListTrackUseCase(trackStoreRespository, tagStoreRespository);
const createTrackUseCase = new CreateTrackUseCase(trackStoreRespository, managedMediaFiles);
const updateTrackUseCase = new UpdateTrackUseCase(trackStoreRespository, managedMediaFiles, removeUnusedMediaUseCase);
const deleteTrackUseCase = new DeleteTrackUseCase(trackStoreRespository, cleanTagUseCase, removeUnusedMediaUseCase);
const importTracksCsvUseCase = new ImportTracksCsvUseCase(trackStoreRespository, fs, managedMediaFiles, removeUnusedMediaUseCase);

const dubbingCutsDir = path.join(app.getPath('userData'), 'media', 'dubbing-cuts');
const dubbingCutStorage = new FsDubbingCutStorage(dubbingCutsDir);
const workflowMediaDir = (workflowId) => path.join(app.getPath('userData'), 'media', workflowId);
const sweepWorkflowMediaUseCase = new SweepWorkflowMediaUseCase(
    stepStoreRespository,
    themeStoreRespository,
    new FsWorkflowMediaStorage(workflowMediaDir)
);

const createWorkflowUseCase = new CreateWorkflowUseCase(workflowStoreRespository);
const updateWorkflowUseCase = new UpdateWorkflowUseCase(workflowStoreRespository);
const deleteWorkflowUseCase = new DeleteWorkflowUseCase(workflowStoreRespository, stepStoreRespository, dubbingCutStorage, sweepWorkflowMediaUseCase);
const listWorkflowUseCase = new ListWorkflowUseCase(workflowStoreRespository);

const createStepUseCase = new CreateStepUseCase(stepStoreRespository, dubbingCutStorage, managedMediaFiles);
const updateStepUseCase = new UpdateStepUseCase(stepStoreRespository, managedMediaFiles, removeUnusedMediaUseCase);
const deleteStepUseCase = new DeleteStepUseCase(stepStoreRespository, dubbingCutStorage, sweepWorkflowMediaUseCase);
const listStepByWorkflowUseCase = new ListStepByWorkflowUseCase(stepStoreRespository);

const cutDubbingVideoUseCase = new CutDubbingVideoUseCase(
    new FfmpegVideoCutter(),
    dubbingCutsDir
);

const getDubbingVideoInfoUseCase = new GetDubbingVideoInfoUseCase(new FfmpegVideoProbe());

const listThemeUseCase = new ListThemeUseCase(themeStoreRespository);
const saveThemeUseCase = new SaveThemeUseCase(themeStoreRespository, removeUnusedMediaUseCase, managedMediaFiles);
const deleteThemeUseCase = new DeleteThemeUseCase(themeStoreRespository, removeUnusedMediaUseCase);
const getThemeUseCase = new GetThemeUseCase(themeStoreRespository);

const createSessionUseCase = new CreateSessionUseCase(stepStoreRespository, getThemeUseCase);

const checkMediaFilesUseCase = new CheckMediaFilesUseCase();
const checkWorkflowMediaUseCase = new CheckWorkflowMediaUseCase(listStepByWorkflowUseCase, listTrackUseCase, checkMediaFilesUseCase, listWorkflowUseCase, themeStoreRespository);

const exportWorkflowUseCase = new ExportWorkflowUseCase(
    listWorkflowUseCase,
    listStepByWorkflowUseCase,
    checkMediaFilesUseCase,
    new ArchiverZipWriter(),
    () => app.getVersion(),
    themeStoreRespository
);
const importWorkflowUseCase = new ImportWorkflowUseCase(
    new ExtractZipReader(),
    createWorkflowUseCase,
    createStepUseCase,
    deleteWorkflowUseCase,
    workflowMediaDir,
    themeStoreRespository
);
const getHistoricalDayUseCase = new GetHistoricalDayUseCase(jsonHistoricalDayRepository);
const getHistoricalEntriesUseCase = new GetHistoricalEntriesUseCase(jsonHistoricalDayRepository);
const saveHistoricalEntryUseCase = new SaveHistoricalEntryUseCase(jsonHistoricalDayRepository);
const saveNumberOneRunUseCase = new SaveNumberOneRunUseCase(jsonHistoricalDayRepository);
const getHistoricalDataStatusUseCase = new GetHistoricalDataStatusUseCase(jsonHistoricalDayRepository);
const importHistoricalDataUseCase = new ImportHistoricalDataUseCase(
    new ExtractZipReader(),
    jsonHistoricalDayRepository,
    cetaitIciDir
);
const listNumberOneRunsUseCase = new ListNumberOneRunsUseCase(jsonHistoricalDayRepository);
const listHistoricalEntriesUseCase = new ListHistoricalEntriesUseCase(jsonHistoricalDayRepository);
const getEventsForDateUseCase = new GetEventsForDateUseCase(jsonDatedEventRepository);
const listDatedEventsUseCase = new ListDatedEventsUseCase(jsonDatedEventRepository);
const saveDatedEventUseCase = new SaveDatedEventUseCase(jsonDatedEventRepository);
const deleteDatedEventUseCase = new DeleteDatedEventUseCase(jsonDatedEventRepository);
const migrateHistoricalEventsUseCase = new MigrateHistoricalEventsUseCase(jsonDatedEventRepository, cetaitIciDir);
const getExportOptionsUseCase = new GetExportOptionsUseCase(listTrackUseCase, listWorkflowUseCase, cetaitIciDir, listThemeUseCase, jsonDatedEventRepository);
const exportDataUseCase = new ExportDataUseCase(
    exportWorkflowUseCase,
    listTrackUseCase,
    listTagUseCase,
    new ArchiverZipWriter(),
    cetaitIciDir,
    () => app.getVersion(),
    listThemeUseCase,
    jsonDatedEventRepository
);
const importDataUseCase = new ImportDataUseCase({
    zipReader: new ExtractZipReader(),
    importTracksCsvUseCase,
    importHistoricalDataUseCase,
    importWorkflowUseCase,
    trackRepository: trackStoreRespository,
    createTagUseCase,
    historicalDayRepository: jsonHistoricalDayRepository,
    dataDir: cetaitIciDir,
    tracksDir: path.join(app.getPath('userData'), 'tracks'),
    themeRepository: themeStoreRespository,
    themesDir: path.join(app.getPath('userData'), 'themes'),
    datedEventRepository: jsonDatedEventRepository,
    migrateHistoricalEventsUseCase,
});
const uninstallAppUseCase = new UninstallAppUseCase(
    () => store.clear(),
    () => Promise.all(['media', 'cetait-ici', 'tracks', 'themes'].map((dir) =>
        fs.promises.rm(path.join(app.getPath('userData'), dir), {recursive: true, force: true})
    )),
    process.platform,
    app.isPackaged,
    process.platform === 'darwin' ? path.resolve(app.getAppPath(), '../../..') : null,
    (itemPath) => shell.trashItem(itemPath),
    () => {
        const uninstaller = path.join(path.dirname(process.execPath), 'Uninstall Kaeros.exe');
        spawn(uninstaller, [], {detached: true, stdio: 'ignore'}).unref();
    }
);

module.exports = {
    listTrackUseCase,
    createTrackUseCase,
    updateTrackUseCase,
    deleteTrackUseCase,
    importTracksCsvUseCase,

    createWorkflowUseCase,
    updateWorkflowUseCase,
    deleteWorkflowUseCase,
    listWorkflowUseCase,

    createStepUseCase,
    updateStepUseCase,
    deleteStepUseCase,
    listStepByWorkflowUseCase,
    cutDubbingVideoUseCase,
    getDubbingVideoInfoUseCase,

    createSessionUseCase,

    listThemeUseCase,
    saveThemeUseCase,
    deleteThemeUseCase,
    getThemeUseCase,

    listTagUseCase,
    createTagUseCase,

    checkWorkflowMediaUseCase,

    exportWorkflowUseCase,
    importWorkflowUseCase,

    uninstallAppUseCase,

    getHistoricalDayUseCase,
    getHistoricalEntriesUseCase,
    saveHistoricalEntryUseCase,
    saveNumberOneRunUseCase,
    getHistoricalDataStatusUseCase,
    importHistoricalDataUseCase,
    listNumberOneRunsUseCase,
    listHistoricalEntriesUseCase,

    getEventsForDateUseCase,
    listDatedEventsUseCase,
    saveDatedEventUseCase,
    deleteDatedEventUseCase,
    migrateHistoricalEventsUseCase,

    getExportOptionsUseCase,
    exportDataUseCase,
    importDataUseCase,

    adoptExternalMediaUseCase
}
