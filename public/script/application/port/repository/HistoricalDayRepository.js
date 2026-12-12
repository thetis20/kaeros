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

    /**
     * @param {string} date YYYY-MM-DD
     * @returns {{score: number, titre: string, realisateurs: string}[]}
     */
    findFilms(date) {
        throw new Error("Not implemented");
    }

    /**
     * @returns {{date: string, artiste: string, titre: string}[]} sorted by date ascending
     */
    findNumerosUn() {
        throw new Error("Not implemented");
    }
}

module.exports = HistoricalDayRepository;
