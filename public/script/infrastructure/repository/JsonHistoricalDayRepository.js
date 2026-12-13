const fs = require('fs');
const path = require('path');
const HistoricalDayRepository = require('../../application/port/repository/HistoricalDayRepository.js');
const {CETAIT_ICI_FILES} = require('../../application/useCase/data/GetExportOptionsUseCase.js');

const MANIFEST_FILE = 'manifest.json';
const MANIFEST_FORMAT = 'kaeros-cetait-ici';
const MANIFEST_VERSION = 1;

class JsonHistoricalDayRepository extends HistoricalDayRepository {

    /**
     * @param {string} dataDir
     */
    constructor(dataDir) {
        super();
        this.dataDir = dataDir;
        this.cache = {};
    }

    findWeather(date) {
        const entry = this.load('meteo-angers.json')[date];
        if (!Array.isArray(entry)) {
            return null;
        }
        const [tmin, tmax, resume, precipitations = null] = entry;
        return {tmin, tmax, resume, precipitations};
    }

    findEvents(date) {
        const entries = this.load('evenements.json')[date];
        if (!Array.isArray(entries)) {
            return [];
        }
        return entries.map(([score, texte]) => ({score, texte}));
    }

    findFilms(date) {
        const entries = this.load('films.json')[date];
        if (!Array.isArray(entries)) {
            return [];
        }
        return entries.map(([score, titre, realisateurs]) => ({score, titre, realisateurs: realisateurs ?? ''}));
    }

    findNumerosUn() {
        if (!this.cache.numerosUn) {
            this.cache.numerosUn = Object.entries(this.load('musique.json'))
                .filter(([, entry]) => Array.isArray(entry))
                .map(([date, [artiste, titre]]) => ({date, artiste, titre}))
                .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
        }
        return this.cache.numerosUn;
    }

    findEntries(date) {
        const hits = this.findNumerosUn();
        let hit = null;
        for (let i = hits.length - 1; i >= 0; i--) {
            if (hits[i].date <= date) {
                hit = hits[i];
                break;
            }
        }
        return {
            meteo: this.findWeather(date),
            evenements: this.findEvents(date),
            films: this.findFilms(date),
            hit,
        };
    }

    writeEntry(category, date, value) {
        const fileName = CETAIT_ICI_FILES[category];
        if (!fileName) {
            throw new Error(`Unknown category: ${category}`);
        }
        const data = {...this.load(fileName)};
        if (value === null || value === undefined || (Array.isArray(value) && value.length === 0)) {
            delete data[date];
        } else {
            data[date] = value;
        }
        const sorted = Object.fromEntries(Object.entries(data).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));

        fs.mkdirSync(this.dataDir, {recursive: true});
        this.writeJson(fileName, sorted);
        this.cache[fileName] = sorted;
        delete this.cache.numerosUn;

        return this.updateManifest(category, sorted);
    }

    updateManifest(category, data) {
        const manifest = this.readManifest() ?? {format: MANIFEST_FORMAT, version: MANIFEST_VERSION};
        const keys = Object.keys(data).sort();
        const sectionName = category === 'hits' ? 'musique' : category;
        const section = {...(manifest[sectionName] && typeof manifest[sectionName] === 'object' ? manifest[sectionName] : {})};
        section.debut = keys[0] ?? null;
        section.fin = keys[keys.length - 1] ?? null;
        section[category === 'hits' ? 'semaines' : 'jours'] = keys.length;
        if (category === 'films') {
            section.films = Object.values(data).reduce((total, entries) => total + (Array.isArray(entries) ? entries.length : 0), 0);
        }
        manifest[sectionName] = section;
        this.writeJson(MANIFEST_FILE, manifest);
        return manifest;
    }

    writeJson(fileName, value) {
        const target = path.join(this.dataDir, fileName);
        fs.writeFileSync(`${target}.tmp`, JSON.stringify(value));
        fs.renameSync(`${target}.tmp`, target);
    }

    reset() {
        this.cache = {};
    }

    /**
     * @returns {object|null}
     */
    readManifest() {
        try {
            const data = JSON.parse(fs.readFileSync(path.join(this.dataDir, 'manifest.json'), 'utf8'));
            return data && typeof data === 'object' && !Array.isArray(data) ? data : null;
        } catch (error) {
            return null;
        }
    }

    load(fileName) {
        if (!(fileName in this.cache)) {
            this.cache[fileName] = this.read(fileName);
        }
        return this.cache[fileName];
    }

    read(fileName) {
        const filePath = path.join(this.dataDir, fileName);
        try {
            const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
            return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
        } catch (error) {
            if (error.code === 'ENOENT') {
                return {};
            }
            console.warn(`Historical day data unavailable (${filePath}): ${error.message}`);
            return {};
        }
    }
}

module.exports = JsonHistoricalDayRepository;
