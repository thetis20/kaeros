const fs = require('fs');
const path = require('path');
const HistoricalDayRepository = require('../../application/port/repository/HistoricalDayRepository.js');

const DEFAULT_DATA_DIR = path.join(__dirname, '../../../data/cetait-ici');

class JsonHistoricalDayRepository extends HistoricalDayRepository {

    /**
     * @param {string} dataDir
     */
    constructor(dataDir = DEFAULT_DATA_DIR) {
        super();
        this.dataDir = dataDir;
        this.cache = {};
    }

    findWeather(date) {
        const entry = this.load('meteo-angers.json')[date];
        if (!Array.isArray(entry)) {
            return null;
        }
        const [tmin, tmax, resume] = entry;
        return {tmin, tmax, resume};
    }

    findEvents(date) {
        const entries = this.load('evenements.json')[date];
        if (!Array.isArray(entries)) {
            return [];
        }
        return entries.map(([score, texte]) => ({score, texte}));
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
            console.warn(`Historical day data unavailable (${filePath}): ${error.message}`);
            return {};
        }
    }
}

module.exports = JsonHistoricalDayRepository;
