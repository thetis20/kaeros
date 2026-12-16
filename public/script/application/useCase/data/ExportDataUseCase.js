const fs = require('fs/promises');
const path = require('path');
const {CETAIT_ICI_FILES} = require('./GetExportOptionsUseCase.js');

const FORMAT = 'kaeros-export';
const VERSION = 1;
const TRACK_KINDS = {musiques: 'musique', bruitages: 'bruitage'};
const DATED_EVENTS_ENTRY = 'evenements-dates/evenements-dates.json';
const TRACK_OPTIONAL_FIELDS = ['artiste', 'titre', 'annee', 'datePremiereN1', 'semainesN1'];

class ExportDataUseCase {
    /**
     * @param {{build: Function}} exportWorkflowUseCase
     * @param {{execute: Function}} listTrackUseCase
     * @param {{execute: Function}} listTagUseCase
     * @param {{write: Function}} zipWriter
     * @param {string} dataDir cetait-ici data directory
     * @param {() => string} getAppVersion
     * @param {{execute: Function}} [listThemeUseCase]
     * @param {{getAll: Function}} [datedEventRepository]
     */
    constructor(exportWorkflowUseCase, listTrackUseCase, listTagUseCase, zipWriter, dataDir, getAppVersion = () => undefined, listThemeUseCase = {execute: async () => []}, datedEventRepository = {getAll: () => []}) {
        this.exportWorkflowUseCase = exportWorkflowUseCase;
        this.listTrackUseCase = listTrackUseCase;
        this.listTagUseCase = listTagUseCase;
        this.zipWriter = zipWriter;
        this.dataDir = dataDir;
        this.getAppVersion = getAppVersion;
        this.listThemeUseCase = listThemeUseCase;
        this.datedEventRepository = datedEventRepository;
    }

    /**
     * @param {{items?: string[], sessionIds?: string[]}} selection
     * @param {string} destZipPath
     * @returns {Promise<{ok: true, path: string, missingTracks: number} | {ok: false, issues: object[]} | {ok: false, error: 'empty'|'write'}>}
     */
    async execute({items = [], sessionIds = []} = {}, destZipPath) {
        const contents = {};
        const entries = [];
        const files = [];

        const sessions = await this._buildSessions(sessionIds);
        if (sessions.issues.length > 0) {
            return {ok: false, issues: sessions.issues};
        }
        if (sessions.built.length > 0) {
            contents.sessions = [];
            sessions.built.forEach(({manifest, files: sessionFiles}, index) => {
                const dir = `sessions/${index + 1}`;
                contents.sessions.push({name: manifest.workflow.name, dir});
                entries.push({name: `${dir}/session.json`, content: JSON.stringify(manifest, null, 2)});
                files.push(...sessionFiles.map(({source, name}) => ({source, name: `${dir}/${name}`})));
            });
        }

        await this._addCetaitIci(items, contents, files);
        this._addDatedEvents(items, contents, entries);
        const missingTracks = await this._addTracks(items, contents, entries, files);
        await this._addThemes(items, contents, entries, files);

        if (Object.keys(contents).length === 0) {
            return {ok: false, error: 'empty'};
        }

        const manifest = {
            format: FORMAT,
            version: VERSION,
            appVersion: this.getAppVersion(),
            exportedAt: new Date().toISOString(),
            contents,
        };

        try {
            await this.zipWriter.write(destZipPath, {
                entries: [{name: 'manifest.json', content: JSON.stringify(manifest, null, 2)}, ...entries],
                files,
            });
        } catch (err) {
            return {ok: false, error: 'write'};
        }

        return {ok: true, path: destZipPath, missingTracks};
    }

    async _buildSessions(sessionIds) {
        const built = [];
        const issues = [];
        for (const id of sessionIds) {
            const result = await this.exportWorkflowUseCase.build(id);
            if (result.ok) {
                built.push(result);
            } else if (result.issues) {
                issues.push(...result.issues);
            }
        }
        return {built, issues};
    }

    async _addCetaitIci(items, contents, files) {
        const sections = await this._readCetaitIciManifest();
        for (const [key, file] of Object.entries(CETAIT_ICI_FILES)) {
            if (!items.includes(key)) {
                continue;
            }
            const source = path.join(this.dataDir, file);
            if (!(await this._exists(source))) {
                continue;
            }
            files.push({source, name: `cetait-ici/${file}`});
            contents[key] = sections[key === 'hits' ? 'musique' : key] || {};
        }
    }

    _addDatedEvents(items, contents, entries) {
        if (!items.includes('evenementsDates')) {
            return;
        }
        const events = this.datedEventRepository.getAll();
        if (events.length === 0) {
            return;
        }
        entries.push({name: DATED_EVENTS_ENTRY, content: JSON.stringify({version: 1, evenements: events})});
        contents.evenementsDates = {count: events.length};
    }

    async _addTracks(items, contents, entries, files) {
        const selectedKinds = Object.entries(TRACK_KINDS).filter(([key]) => items.includes(key));
        if (selectedKinds.length === 0) {
            return 0;
        }

        const tags = await this.listTagUseCase.execute();
        const tagNames = new Map(tags.map((tag) => [tag.id, tag.name]));
        const tracks = await this.listTrackUseCase.execute();

        const exported = [];
        const counts = {};
        let missing = 0;
        for (const [key, kind] of selectedKinds) {
            counts[key] = 0;
            for (const track of tracks.filter((t) => t.kind === kind)) {
                if (!track.src || !(await this._exists(track.src))) {
                    missing++;
                    continue;
                }
                const file = `tracks/files/${track.id}${path.extname(track.src)}`;
                const entry = {
                    id: track.id,
                    kind: track.kind,
                    name: track.name,
                    tags: (track.tags || []).map((id) => tagNames.get(id)).filter((name) => name !== undefined),
                    startOffsetMs: track.startOffsetMs,
                };
                for (const field of TRACK_OPTIONAL_FIELDS) {
                    if (track[field] !== undefined) {
                        entry[field] = track[field];
                    }
                }
                entry.file = file;
                exported.push(entry);
                files.push({source: track.src, name: file});
                counts[key]++;
            }
        }

        if (exported.length > 0) {
            entries.push({name: 'tracks/tracks.json', content: JSON.stringify(exported, null, 2)});
        }
        for (const [key, count] of Object.entries(counts)) {
            if (count > 0) {
                contents[key] = {count};
            }
        }
        return missing;
    }

    async _addThemes(items, contents, entries, files) {
        if (!items.includes('themes')) {
            return;
        }

        const themes = await this.listThemeUseCase.execute();
        if (themes.length === 0) {
            return;
        }

        const exported = [];
        for (const theme of themes) {
            const entry = {id: theme.id, name: theme.name};
            for (const [field, suffix] of [['imageBackground', 'image'], ['dubbingBackground', 'dubbing']]) {
                const source = theme[field];
                if (!source || !(await this._exists(source))) {
                    entry[field] = null;
                    continue;
                }
                const file = `themes/files/${theme.id}-${suffix}${path.extname(source)}`;
                entry[field] = file;
                files.push({source, name: file});
            }
            exported.push(entry);
        }

        entries.push({name: 'themes/themes.json', content: JSON.stringify(exported, null, 2)});
        contents.themes = {count: exported.length};
    }

    async _readCetaitIciManifest() {
        try {
            const data = JSON.parse(await fs.readFile(path.join(this.dataDir, 'manifest.json'), 'utf8'));
            return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
        } catch (err) {
            return {};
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
}

ExportDataUseCase.FORMAT = FORMAT;
ExportDataUseCase.VERSION = VERSION;
ExportDataUseCase.DATED_EVENTS_ENTRY = DATED_EVENTS_ENTRY;

module.exports = ExportDataUseCase;
