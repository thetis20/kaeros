const {assertHistoricalDate} = require('./assertHistoricalDate.js');

const CURRENT_MAX_DAYS = 14;
const PREVIOUS_MAX_DAYS = 92;
const MAX_PREVIOUS = 2;

class GetHistoricalDayUseCase {

    /**
     * @param {HistoricalDayRepository} historicalDayRepository
     * @param {() => Date} now
     */
    constructor(historicalDayRepository, now = () => new Date()) {
        this.historicalDayRepository = historicalDayRepository;
        this.now = now;
    }

    /**
     * @param {string} date YYYY-MM-DD
     */
    execute(date) {
        assertHistoricalDate(date, this.now());
        return {
            date,
            meteo: this.historicalDayRepository.findWeather(date),
            radio: this.findRadio(date),
        };
    }

    findRadio(date) {
        const entries = this.historicalDayRepository.findNumerosUn();
        const sameSong = (a, b) => a.artiste === b.artiste && a.titre === b.titre;
        let index = -1;
        for (let i = entries.length - 1; i >= 0; i--) {
            if (entries[i].date <= date) {
                index = i;
                break;
            }
        }
        if (index < 0 || this.daysBetween(entries[index].date, date) >= CURRENT_MAX_DAYS) {
            return {actuel: null, precedents: []};
        }

        const current = entries[index];
        let start = index;
        while (start > 0 && sameSong(entries[start - 1], current)) {
            start--;
        }
        const trackId = entries.slice(start, index + 1).find((entry) => entry.trackId)?.trackId ?? null;

        const precedents = [];
        const seen = [current];
        for (let i = start - 1; i >= 0 && precedents.length < MAX_PREVIOUS; i--) {
            const entry = entries[i];
            if (this.daysBetween(entry.date, date) > PREVIOUS_MAX_DAYS) {
                break;
            }
            if (!seen.some((other) => sameSong(other, entry))) {
                seen.push(entry);
                precedents.push({artiste: entry.artiste, titre: entry.titre, trackId: entry.trackId ?? null});
            }
        }

        return {
            actuel: {
                artiste: current.artiste,
                titre: current.titre,
                depuis: entries[start].date,
                semaines: index - start + 1,
                trackId,
            },
            precedents,
        };
    }

    daysBetween(from, to) {
        return Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
    }
}

module.exports = GetHistoricalDayUseCase;
