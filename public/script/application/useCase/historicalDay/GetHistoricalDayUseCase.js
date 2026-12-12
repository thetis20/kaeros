const MIN_DATE = '1965-01-01';
const CURRENT_MAX_DAYS = 14;
const PREVIOUS_MAX_DAYS = 92;
const MAX_PREVIOUS = 2;
const DATE_FORMAT = /^(\d{4})-(\d{2})-(\d{2})$/;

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
     * @param {number} daysBefore
     * @param {number} filmDays
     */
    execute(date, daysBefore = 3, filmDays = 7) {
        this.assertValid(date);
        const jours = [];
        for (let offset = 0; offset <= daysBefore; offset++) {
            const jourDate = this.shift(date, -offset);
            jours.push({
                date: jourDate,
                offset,
                evenements: this.historicalDayRepository.findEvents(jourDate),
            });
        }
        return {
            date,
            meteo: this.historicalDayRepository.findWeather(date),
            jours,
            cinema: this.findCinema(date, filmDays),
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

        const precedents = [];
        const seen = [current];
        for (let i = start - 1; i >= 0 && precedents.length < MAX_PREVIOUS; i--) {
            const entry = entries[i];
            if (this.daysBetween(entry.date, date) > PREVIOUS_MAX_DAYS) {
                break;
            }
            if (!seen.some((other) => sameSong(other, entry))) {
                seen.push(entry);
                precedents.push({artiste: entry.artiste, titre: entry.titre});
            }
        }

        return {
            actuel: {
                artiste: current.artiste,
                titre: current.titre,
                depuis: entries[start].date,
                semaines: index - start + 1,
            },
            precedents,
        };
    }

    daysBetween(from, to) {
        return Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
    }

    findCinema(date, filmDays) {
        const cinema = [];
        for (let offset = 0; offset < filmDays; offset++) {
            const filmDate = this.shift(date, -offset);
            for (const {score, titre, realisateurs} of this.historicalDayRepository.findFilms(filmDate)) {
                cinema.push({date: filmDate, titre, realisateurs, score});
            }
        }
        return cinema.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.score - a.score));
    }

    assertValid(date) {
        const match = typeof date === 'string' ? DATE_FORMAT.exec(date) : null;
        if (!match || this.shift(date, 0) !== date) {
            throw new Error(`Invalid date: ${date}`);
        }
        if (date < MIN_DATE || date > this.today()) {
            throw new Error(`Date out of range: ${date}`);
        }
    }

    today() {
        const now = this.now();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        return `${now.getFullYear()}-${month}-${day}`;
    }

    shift(date, days) {
        const [year, month, day] = date.split('-').map(Number);
        const shifted = new Date(Date.UTC(year, month - 1, day + days));
        return shifted.toISOString().slice(0, 10);
    }
}

module.exports = GetHistoricalDayUseCase;
