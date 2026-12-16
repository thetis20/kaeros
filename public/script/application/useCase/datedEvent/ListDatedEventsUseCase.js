const {normalizeText, queryWords, matchesWords, paginate, parseYear} = require('./listing.js');

class ListDatedEventsUseCase {

    /**
     * @param {DatedEventRepository} datedEventRepository
     */
    constructor(datedEventRepository) {
        this.datedEventRepository = datedEventRepository;
        this.indexed = new WeakMap();
    }

    /**
     * @param {{query?: string, tag?: string|null, year?: number|null, page?: number}} params
     */
    execute({query = '', tag = null, year = null, page = 1} = {}) {
        const {sorted, haystacks, years, tags} = this.index();
        const wantedYear = parseYear(year);
        const words = queryWords(query);
        const wantedTag = typeof tag === 'string' && tag !== '' ? tag : null;

        const filtered = sorted.filter((event) => {
            if (wantedTag !== null && !event.tags.includes(wantedTag)) {
                return false;
            }
            if (wantedYear !== null && !(Number(event.debut.slice(0, 4)) <= wantedYear && wantedYear <= Number((event.fin ?? event.debut).slice(0, 4)))) {
                return false;
            }
            return words.length === 0 || matchesWords(haystacks.get(event), words);
        });

        return {...paginate(filtered, page), years, tags};
    }

    index() {
        const events = this.datedEventRepository.getAll();
        let entry = this.indexed.get(events);
        if (!entry) {
            const sorted = [...events].sort((a, b) =>
                (a.debut < b.debut ? 1 : a.debut > b.debut ? -1 : 0)
                || String(b.heureDebut ?? '').localeCompare(String(a.heureDebut ?? ''))
                || a.titre.localeCompare(b.titre, 'fr'));
            const haystacks = new Map();
            const years = new Set();
            const tags = new Set();
            for (const event of sorted) {
                haystacks.set(event, normalizeText(`${event.titre} ${event.description ?? ''} ${event.tags.join(' ')} ${event.debut}`));
                const last = Number((event.fin ?? event.debut).slice(0, 4));
                for (let y = Number(event.debut.slice(0, 4)); y <= last; y++) {
                    years.add(y);
                }
                event.tags.forEach((name) => tags.add(name));
            }
            entry = {
                sorted,
                haystacks,
                years: [...years].sort((a, b) => b - a),
                tags: [...tags].sort((a, b) => a.localeCompare(b, 'fr')),
            };
            this.indexed.set(events, entry);
        }
        return entry;
    }
}

module.exports = ListDatedEventsUseCase;
