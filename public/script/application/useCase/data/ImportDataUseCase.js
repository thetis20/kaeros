const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const Audio = require('../../entity/Audio.js');
const ValidTrackUseCase = require('../track/ValidTrackUseCase.js');
const DatedEvent = require('../../entity/DatedEvent.js');
const {CETAIT_ICI_FILES} = require('./GetExportOptionsUseCase.js');

const EXPORT_FORMAT = 'kaeros-export';
const LEGACY_CETAIT_ICI_FORMAT = 'kaeros-cetait-ici';
const SESSION_FORMAT = 'kaeros-session';
const VERSION = 1;
const MANIFEST_FILE = 'manifest.json';
// Older archives hold events and films per day: they are copied, then converted to dated events.
const IMPORTABLE_FILES = {...CETAIT_ICI_FILES, evenements: 'evenements.json', films: 'films.json'};
const TRACK_OPTIONAL_FIELDS = ['artiste', 'titre', 'annee', 'datePremiereN1', 'semainesN1'];
const LEGACY_TAG_KEYS = ['musique', 'bruitage'];
const DATED_EVENTS_ENTRY = path.join('evenements-dates', 'evenements-dates.json');
const SAFE_ID = /^[A-Za-z0-9_-]+$/;
const SAFE_EXTENSION = /^\.[A-Za-z0-9]{1,10}$/;

class ImportError extends Error {
    constructor(code) {
        super(code);
        this.code = code;
    }
}

class ImportDataUseCase {
    /**
     * @param {object} deps
     * @param {{extract: Function}} deps.zipReader
     * @param {{execute: Function}} deps.importTracksCsvUseCase
     * @param {{execute: Function}} deps.importHistoricalDataUseCase
     * @param {{execute: Function, importFromDir: Function}} deps.importWorkflowUseCase
     * @param {{getAll: Function, create: Function, update: Function}} deps.trackRepository
     * @param {{execute: Function}} deps.createTagUseCase
     * @param {{reset: Function}} deps.historicalDayRepository
     * @param {string} deps.dataDir cetait-ici data directory
     * @param {string} deps.tracksDir
     * @param {{getAll: Function, create: Function, update: Function}} deps.themeRepository
     * @param {string} deps.themesDir
     * @param {{getAll: Function, saveAll: Function}} [deps.datedEventRepository]
     * @param {{merge: Function}} [deps.migrateHistoricalEventsUseCase]
     */
    constructor({
        zipReader,
        importTracksCsvUseCase,
        importHistoricalDataUseCase,
        importWorkflowUseCase,
        trackRepository,
        createTagUseCase,
        historicalDayRepository,
        dataDir,
        tracksDir,
        themeRepository,
        themesDir,
        datedEventRepository,
        migrateHistoricalEventsUseCase,
    }) {
        this.zipReader = zipReader;
        this.importTracksCsvUseCase = importTracksCsvUseCase;
        this.importHistoricalDataUseCase = importHistoricalDataUseCase;
        this.importWorkflowUseCase = importWorkflowUseCase;
        this.trackRepository = trackRepository;
        this.createTagUseCase = createTagUseCase;
        this.historicalDayRepository = historicalDayRepository;
        this.dataDir = dataDir;
        this.tracksDir = tracksDir;
        this.themeRepository = themeRepository;
        this.themesDir = themesDir;
        this.datedEventRepository = datedEventRepository;
        this.migrateHistoricalEventsUseCase = migrateHistoricalEventsUseCase;
        this.validTrackUseCase = new ValidTrackUseCase();
    }

    /**
     * @param {string} filePath
     * @returns {Promise<{ok: true, imported: object} | {ok: false, error: 'invalid'|'version'|'step'|'invalid-header'|'generic'}>}
     */
    async execute(filePath) {
        try {
            if (path.extname(filePath).toLowerCase() === '.csv') {
                return await this._importCsv(filePath);
            }
            return await this._importZip(filePath);
        } catch (err) {
            return {ok: false, error: err instanceof ImportError ? err.code : 'generic'};
        }
    }

    async _importCsv(csvPath) {
        const result = await this.importTracksCsvUseCase.execute(csvPath);
        if (!result.ok) {
            return {ok: false, error: result.error === 'invalid-header' ? 'invalid-header' : 'generic'};
        }
        const {created, updated, missing, invalid} = result;
        return {ok: true, imported: {tracks: {created, updated, missing, invalid}}};
    }

    async _importZip(zipPath) {
        const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'kaeros-data-'));
        try {
            try {
                await this.zipReader.extract(zipPath, tmpDir);
            } catch (err) {
                throw new ImportError('invalid');
            }

            const manifest = await this._readJson(path.join(tmpDir, MANIFEST_FILE)).catch(() => null);
            if (this._isPlainObject(manifest) && manifest.format === EXPORT_FORMAT) {
                if (manifest.version !== VERSION) {
                    throw new ImportError('version');
                }
                return await this._importExport(tmpDir, manifest);
            }
            if (this._isPlainObject(manifest) && manifest.format === LEGACY_CETAIT_ICI_FORMAT) {
                return await this._importLegacyCetaitIci(zipPath);
            }

            const session = await this._readJson(path.join(tmpDir, 'session.json')).catch(() => null);
            if (this._isPlainObject(session) && session.format === SESSION_FORMAT) {
                const result = await this.importWorkflowUseCase.importFromDir(tmpDir);
                return result.ok ? {ok: true, imported: {sessions: 1}} : {ok: false, error: result.error};
            }

            throw new ImportError('invalid');
        } finally {
            await fs.rm(tmpDir, {recursive: true, force: true}).catch(() => {});
        }
    }

    async _importLegacyCetaitIci(zipPath) {
        const result = await this.importHistoricalDataUseCase.execute(zipPath);
        if (!result.ok) {
            return {ok: false, error: result.error};
        }
        const imported = {};
        for (const [key, section] of [['meteo', 'meteo'], ['evenements', 'evenements'], ['films', 'films'], ['hits', 'musique']]) {
            const data = result.manifest[section];
            if (this._isPlainObject(data)) {
                imported[key] = {debut: data.debut, fin: data.fin};
            }
        }
        this._mergeMigratedEvents(imported);
        return {ok: true, imported};
    }

    async _importExport(tmpDir, manifest) {
        const imported = {};

        const themes = await this._importThemes(tmpDir);
        if (themes) {
            imported.themes = themes;
        }

        const sessionDirs = await this._sessionDirs(tmpDir);
        let sessions = 0;
        for (const dir of sessionDirs) {
            const result = await this.importWorkflowUseCase.importFromDir(dir);
            if (!result.ok) {
                throw new ImportError(result.error);
            }
            sessions++;
        }
        if (sessions > 0) {
            imported.sessions = sessions;
        }

        const cetaitIci = await this._importCetaitIci(tmpDir, manifest);
        Object.assign(imported, cetaitIci);

        const datedEvents = await this._importDatedEvents(tmpDir);
        if (datedEvents) {
            imported.evenementsDates = datedEvents;
        } else if (cetaitIci.evenements || cetaitIci.films) {
            this._mergeMigratedEvents(imported);
        }

        const tracks = await this._importTracks(tmpDir);
        if (tracks) {
            imported.tracks = tracks;
        }

        return {ok: true, imported};
    }

    async _sessionDirs(tmpDir) {
        const root = path.join(tmpDir, 'sessions');
        let names;
        try {
            names = await fs.readdir(root);
        } catch (err) {
            return [];
        }
        return names
            .sort((a, b) => a.localeCompare(b, undefined, {numeric: true}))
            .map((name) => path.join(root, name));
    }

    async _importCetaitIci(tmpDir, manifest) {
        const contents = this._isPlainObject(manifest.contents) ? manifest.contents : {};
        const present = [];
        for (const [key, file] of Object.entries(IMPORTABLE_FILES)) {
            const source = path.join(tmpDir, 'cetait-ici', file);
            if (await this._exists(source)) {
                if (!this._isPlainObject(await this._readJson(source))) {
                    throw new ImportError('invalid');
                }
                present.push({key, file, source});
            }
        }
        if (present.length === 0) {
            return {};
        }

        await fs.mkdir(this.dataDir, {recursive: true});
        for (const {file, source} of present) {
            await this._atomicCopy(source, path.join(this.dataDir, file));
        }

        const manifestPath = path.join(this.dataDir, MANIFEST_FILE);
        let dataManifest = await this._readJson(manifestPath).catch(() => null);
        if (!this._isPlainObject(dataManifest)) {
            dataManifest = {format: LEGACY_CETAIT_ICI_FORMAT, version: VERSION};
        }

        const imported = {};
        for (const {key} of present) {
            const section = this._isPlainObject(contents[key]) ? contents[key] : {};
            dataManifest[key === 'hits' ? 'musique' : key] = section;
            imported[key] = {debut: section.debut, fin: section.fin};
        }
        await fs.writeFile(`${manifestPath}.tmp`, JSON.stringify(dataManifest, null, 2));
        await fs.rename(`${manifestPath}.tmp`, manifestPath);

        this.historicalDayRepository.reset();
        return imported;
    }

    _mergeMigratedEvents(imported) {
        if (!this.migrateHistoricalEventsUseCase) {
            return;
        }
        try {
            const {created} = this.migrateHistoricalEventsUseCase.merge();
            if (created > 0) {
                imported.evenementsDates = {created, updated: 0};
            }
        } catch (err) {
            console.error('Could not convert the imported events to dated events:', err);
        }
    }

    async _importDatedEvents(tmpDir) {
        const file = path.join(tmpDir, DATED_EVENTS_ENTRY);
        if (!(await this._exists(file))) {
            return null;
        }
        const data = await this._readJson(file);
        if (!this._isPlainObject(data) || data.version !== VERSION || !Array.isArray(data.evenements)) {
            throw new ImportError('invalid');
        }

        const events = [...this.datedEventRepository.getAll()];
        const indexById = new Map(events.map((event, index) => [event.id, index]));
        const previousIds = new Set(indexById.keys());
        const createdIds = new Set();
        const updatedIds = new Set();
        for (const entry of data.evenements) {
            if (!this._isPlainObject(entry) || typeof entry.id !== 'string' || !SAFE_ID.test(entry.id)) {
                continue;
            }
            let event;
            try {
                event = {...DatedEvent.normalize(entry, {id: entry.id})};
            } catch (err) {
                continue;
            }
            if (indexById.has(entry.id)) {
                events[indexById.get(entry.id)] = event;
            } else {
                indexById.set(entry.id, events.push(event) - 1);
            }
            (previousIds.has(entry.id) ? updatedIds : createdIds).add(entry.id);
        }

        this.datedEventRepository.saveAll(events);
        return {created: createdIds.size, updated: updatedIds.size};
    }

    async _importTracks(tmpDir) {
        const tracksFile = path.join(tmpDir, 'tracks', 'tracks.json');
        if (!(await this._exists(tracksFile))) {
            return null;
        }
        const entries = await this._readJson(tracksFile);
        if (!Array.isArray(entries)) {
            throw new ImportError('invalid');
        }

        const filesRoot = path.resolve(tmpDir, 'tracks', 'files');
        const existingById = new Map((await this.trackRepository.getAll()).map((track) => [track.id, track]));
        const tagIds = new Map();
        const result = {created: 0, updated: 0, missing: 0, invalid: 0};

        for (const entry of entries) {
            if (!this._isPlainObject(entry) || typeof entry.id !== 'string' || !SAFE_ID.test(entry.id) || typeof entry.file !== 'string') {
                result.invalid++;
                continue;
            }

            const source = path.resolve(tmpDir, entry.file);
            if (!source.startsWith(filesRoot + path.sep) || !(await this._isFile(source))) {
                result.missing++;
                continue;
            }

            const extension = path.extname(entry.file);
            const destination = path.join(this.tracksDir, `${entry.id}${SAFE_EXTENSION.test(extension) ? extension : ''}`);
            const existing = existingById.get(entry.id);

            let track;
            try {
                const tags = await this._resolveTagIds(entry.tags, tagIds);
                const options = {kind: entry.kind};
                for (const field of TRACK_OPTIONAL_FIELDS) {
                    if (entry[field] !== undefined) {
                        options[field] = entry[field];
                    }
                }
                track = new Audio(entry.id, entry.name, destination, tags, entry.startOffsetMs, existing && existing.createdAt, undefined, options);
                this.validTrackUseCase.execute(track);
            } catch (err) {
                result.invalid++;
                continue;
            }

            await fs.mkdir(this.tracksDir, {recursive: true});
            await fs.copyFile(source, destination);

            if (existing) {
                await this.trackRepository.update(entry.id, track);
                result.updated++;
            } else {
                await this.trackRepository.create(track);
                existingById.set(entry.id, track);
                result.created++;
            }
        }

        return result;
    }

    async _importThemes(tmpDir) {
        const themesFile = path.join(tmpDir, 'themes', 'themes.json');
        if (!(await this._exists(themesFile))) {
            return null;
        }
        const entries = await this._readJson(themesFile);
        if (!Array.isArray(entries)) {
            throw new ImportError('invalid');
        }

        const filesRoot = path.resolve(tmpDir, 'themes', 'files');
        const themes = [...(await this.themeRepository.getAll())];
        const result = {created: 0, updated: 0, invalid: 0};

        for (const entry of entries) {
            if (!this._isPlainObject(entry) || typeof entry.id !== 'string' || !SAFE_ID.test(entry.id)
                || typeof entry.name !== 'string' || entry.name.trim() === '') {
                result.invalid++;
                continue;
            }

            const name = entry.name.trim();
            const existing = themes.find((theme) => theme.id === entry.id)
                || themes.find((theme) => String(theme.name ?? '').trim().toLowerCase() === name.toLowerCase());
            const id = existing ? existing.id : entry.id;

            const backgrounds = {};
            for (const field of ['imageBackground', 'dubbingBackground']) {
                backgrounds[field] = await this._copyThemeBackground(entry[field], filesRoot, tmpDir, `${id}-${field}`);
            }

            const now = new Date();
            if (existing) {
                const updated = {...existing, name, ...backgrounds, updatedAt: now};
                await this.themeRepository.update(existing.id, updated);
                themes.splice(themes.indexOf(existing), 1, updated);
                result.updated++;
            } else {
                const created = {id, name, ...backgrounds, createdAt: now, updatedAt: now};
                await this.themeRepository.create(created);
                themes.push(created);
                result.created++;
            }
        }

        return result;
    }

    async _copyThemeBackground(file, filesRoot, tmpDir, baseName) {
        if (typeof file !== 'string' || file === '') {
            return null;
        }
        const source = path.resolve(tmpDir, file);
        if (!source.startsWith(filesRoot + path.sep) || !(await this._isFile(source))) {
            return null;
        }
        const extension = path.extname(file);
        const destination = path.join(this.themesDir, `${baseName}${SAFE_EXTENSION.test(extension) ? extension : ''}`);
        await fs.mkdir(this.themesDir, {recursive: true});
        await fs.copyFile(source, destination);
        return destination;
    }

    async _resolveTagIds(names, cache) {
        if (!Array.isArray(names)) {
            throw new Error('Invalid tags');
        }
        const ids = [];
        for (const name of names) {
            if (typeof name !== 'string' || name.trim() === '') {
                throw new Error('Invalid tag');
            }
            const key = name.trim().toLowerCase();
            if (LEGACY_TAG_KEYS.includes(key)) continue;
            if (!cache.has(key)) {
                cache.set(key, (await this.createTagUseCase.execute({name})).id);
            }
            ids.push(cache.get(key));
        }
        return ids;
    }

    async _atomicCopy(source, target) {
        await fs.copyFile(source, `${target}.tmp`);
        await fs.rename(`${target}.tmp`, target);
    }

    async _readJson(filePath) {
        try {
            return JSON.parse(await fs.readFile(filePath, 'utf8'));
        } catch (err) {
            throw new ImportError('invalid');
        }
    }

    async _exists(filePath) {
        try {
            await fs.access(filePath);
            return true;
        } catch (err) {
            return false;
        }
    }

    async _isFile(filePath) {
        try {
            return (await fs.lstat(filePath)).isFile();
        } catch (err) {
            return false;
        }
    }

    _isPlainObject(value) {
        return value !== null && typeof value === 'object' && !Array.isArray(value);
    }
}

module.exports = ImportDataUseCase;
