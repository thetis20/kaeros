const {normalizeText, queryWords, matchesWords, paginate, parseYear} = require('../datedEvent/listing.js');

const CATEGORIES = {
    meteo: {
        load: (repository) => repository.findAllWeather(),
        text: ({date, resume}) => `${date} ${resume}`,
    },
    hits: {
        load: (repository) => repository.findNumerosUn(),
        text: ({date, artiste, titre}) => `${date} ${artiste} ${titre}`,
    },
};

class ListHistoricalEntriesUseCase {

    /**
     * @param {HistoricalDayRepository} historicalDayRepository
     */
    constructor(historicalDayRepository) {
        this.historicalDayRepository = historicalDayRepository;
        this.indexed = new WeakMap();
    }

    /**
     * @param {{category: 'meteo'|'hits', query?: string, year?: number|null, page?: number}} params
     */
    execute({category, query = '', year = null, page = 1} = {}) {
        if (!Object.prototype.hasOwnProperty.call(CATEGORIES, category)) {
            throw new Error(`Invalid category: ${category}`);
        }
        const {sorted, haystacks, years} = this.index(category);
        const wantedYear = parseYear(year);
        const words = queryWords(query);

        const filtered = sorted.filter((entry) =>
            (wantedYear === null || entry.date.startsWith(`${wantedYear}-`))
            && (words.length === 0 || matchesWords(haystacks.get(entry), words)));

        return {...paginate(filtered, page), years};
    }

    index(category) {
        const entries = CATEGORIES[category].load(this.historicalDayRepository);
        let entry = this.indexed.get(entries);
        if (!entry) {
            const sorted = [...entries].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
            const haystacks = new Map(sorted.map((item) => [item, normalizeText(CATEGORIES[category].text(item))]));
            const years = [...new Set(sorted.map(({date}) => Number(date.slice(0, 4))))].sort((a, b) => b - a);
            entry = {sorted, haystacks, years};
            this.indexed.set(entries, entry);
        }
        return entry;
    }
}

module.exports = ListHistoricalEntriesUseCase;
