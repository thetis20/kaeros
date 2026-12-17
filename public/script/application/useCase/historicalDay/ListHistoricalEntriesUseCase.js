const {normalizeText, queryWords, matchesWords, paginate, parseYear} = require('../datedEvent/listing.js');
const {groupRuns} = require('./numberOneRuns.js');

const yearOf = (date) => Number(date.slice(0, 4));

const CATEGORIES = {
    meteo: {
        load: (repository) => repository.findAllWeather(),
        items: (entries) => entries,
        output: (item) => item,
        text: ({date, resume}) => `${date} ${resume}`,
        years: ({date}) => [yearOf(date)],
    },
    hits: {
        load: (repository) => repository.findNumerosUn(),
        items: (entries) => groupRuns(entries),
        output: ({date, fin, artiste, titre, semaines, trackId}) => ({date, fin, artiste, titre, semaines, trackId}),
        text: ({dates, artiste, titre}) => `${dates.join(' ')} ${artiste} ${titre}`,
        years: ({dates}) => dates.map(yearOf),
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
        const {sorted, years} = this.index(category);
        const wantedYear = parseYear(year);
        const words = queryWords(query);

        const filtered = sorted.filter((entry) =>
            (wantedYear === null || entry.years.has(wantedYear))
            && (words.length === 0 || matchesWords(entry.haystack, words)));

        return {...paginate(filtered.map(({item}) => item), page), years};
    }

    index(category) {
        const entries = CATEGORIES[category].load(this.historicalDayRepository);
        let entry = this.indexed.get(entries);
        if (!entry) {
            const {items, output, text, years: yearsOf} = CATEGORIES[category];
            const sorted = items(entries)
                .map((item) => ({
                    item: output(item),
                    haystack: normalizeText(text(item)),
                    years: new Set(yearsOf(item)),
                }))
                .sort((a, b) => (a.item.date < b.item.date ? 1 : a.item.date > b.item.date ? -1 : 0));
            const years = [...new Set(sorted.flatMap(({years: entryYears}) => [...entryYears]))].sort((a, b) => b - a);
            entry = {sorted, years};
            this.indexed.set(entries, entry);
        }
        return entry;
    }
}

module.exports = ListHistoricalEntriesUseCase;
