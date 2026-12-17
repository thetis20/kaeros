class HistoricalDayRepository {

    /**
     * @param {string} date YYYY-MM-DD
     * @returns {{tmin: number|null, tmax: number|null, resume: string}|null}
     */
    findWeather(date) {
        throw new Error("Not implemented");
    }

    /**
     * @returns {{date: string, tmin: number|null, tmax: number|null, resume: string, precipitations: number|null}[]}
     */
    findAllWeather() {
        throw new Error("Not implemented");
    }

    /**
     * @returns {{date: string, artiste: string, titre: string, trackId: string|null}[]} sorted by date ascending
     */
    findNumerosUn() {
        throw new Error("Not implemented");
    }

    /**
     * @param {string} date YYYY-MM-DD
     * @returns {{meteo: object|null, hit: {date: string, artiste: string, titre: string, trackId: string|null}|null}}
     */
    findEntries(date) {
        throw new Error("Not implemented");
    }

    /**
     * @param {'meteo'|'hits'} category
     * @param {string} date YYYY-MM-DD
     * @param {Array|null} value positional form, null deletes the entry
     * @returns {object} updated manifest
     */
    writeEntry(category, date, value) {
        throw new Error("Not implemented");
    }

    /**
     * @param {'meteo'|'hits'} category
     * @param {Object<string, Array|null>} changes date (YYYY-MM-DD) to positional form, null deletes the entry
     * @returns {object} updated manifest
     */
    writeEntries(category, changes) {
        throw new Error("Not implemented");
    }
}

module.exports = HistoricalDayRepository;
