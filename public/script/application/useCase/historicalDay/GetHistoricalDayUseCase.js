const MIN_DATE = '1965-01-01';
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
        };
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
