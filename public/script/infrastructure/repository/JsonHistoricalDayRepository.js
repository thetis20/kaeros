const fs = require('fs');
const path = require('path');
const HistoricalDayRepository = require('../../application/port/repository/HistoricalDayRepository.js');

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
