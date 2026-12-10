class HistoricalDayRepository {

    /**
     * @param {string} date YYYY-MM-DD
     * @returns {{tmin: number|null, tmax: number|null, resume: string}|null}
     */
    findWeather(date) {
        throw new Error("Not implemented");
    }

    /**
     * @param {string} date YYYY-MM-DD
     * @returns {{score: number, texte: string}[]}
     */
    findEvents(date) {
        throw new Error("Not implemented");
    }
}

module.exports = HistoricalDayRepository;
