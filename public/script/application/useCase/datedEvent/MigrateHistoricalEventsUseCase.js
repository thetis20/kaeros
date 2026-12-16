const fs = require('fs');
const path = require('path');
const {createHash} = require('crypto');
const DatedEvent = require('../../entity/DatedEvent.js');
const {shiftDate} = require('../historicalDay/assertHistoricalDate.js');
const {tagsForText} = require('./eventTagRules.js');

const EVENTS_FILE = 'evenements.json';
const FILMS_FILE = 'films.json';
const EVENT_DAYS_AFTER = 3;
const FILM_DAYS_AFTER = 6;
const FILM_TAG = 'Cinéma';

const hashId = (prefix, source, date, text) =>
    `${prefix}-${createHash('sha1').update(`${source}\n${date}\n${text}`).digest('hex').slice(0, 20)}`;

class MigrateHistoricalEventsUseCase {

    /**
     * @param {DatedEventRepository} datedEventRepository
     * @param {string} dataDir cetait-ici data directory holding evenements.json and films.json
     */
    constructor(datedEventRepository, dataDir) {
        this.datedEventRepository = datedEventRepository;
        this.dataDir = dataDir;
    }

    /**
     * Startup conversion: only when the dated events file does not exist yet and a source does.
     * @returns {{migrated: boolean, created: number}}
     */
    execute() {
        if (this.datedEventRepository.exists() || !this.hasSource()) {
            return {migrated: false, created: 0};
        }
        const events = this.buildEvents();
        this.datedEventRepository.saveAll(events);
        return {migrated: true, created: events.length};
    }

    /**
     * Used after importing an old archive: adds only the ids that are missing.
     * @returns {{created: number}}
     */
    merge() {
        if (!this.hasSource()) {
            return {created: 0};
        }
        const existing = this.datedEventRepository.getAll();
        const known = new Set(existing.map((event) => event.id));
        const added = this.buildEvents().filter((event) => !known.has(event.id));
        if (added.length > 0) {
            this.datedEventRepository.saveAll([...existing, ...added]);
        }
        return {created: added.length};
    }

    hasSource() {
        return [EVENTS_FILE, FILMS_FILE].some((name) => fs.existsSync(path.join(this.dataDir, name)));
    }

    buildEvents() {
        const byId = new Map();
        for (const event of [...this.convertEvents(), ...this.convertFilms()]) {
            if (event !== null && !byId.has(event.id)) {
                byId.set(event.id, event);
            }
        }
        return [...byId.values()];
    }

    convertEvents() {
        const converted = [];
        for (const [date, text, score] of this.entries(EVENTS_FILE)) {
            converted.push(this.toEvent({
                id: hashId('evt', EVENTS_FILE, date, text),
                titre: text,
                description: '',
                debut: date,
                afficherAu: shiftDate(date, EVENT_DAYS_AFTER),
                tags: tagsForText(text),
                score,
            }));
        }
        return converted;
    }

    convertFilms() {
        const converted = [];
        for (const [date, titre, score, realisateurs] of this.entries(FILMS_FILE)) {
            converted.push(this.toEvent({
                id: hashId('film', FILMS_FILE, date, titre),
                titre,
                description: realisateurs,
                debut: date,
                afficherAu: shiftDate(date, FILM_DAYS_AFTER),
                tags: [FILM_TAG],
                score,
            }));
        }
        return converted;
    }

    toEvent({id, ...fields}) {
        try {
            return {...DatedEvent.normalize(fields, {id})};
        } catch (error) {
            console.warn(`Skipped an unconvertible entry (${fields.debut}): ${error.message}`);
            return null;
        }
    }

    /**
     * @returns {Array<[string, string, number, string]>} [date, text, score, extra]
     */
    entries(fileName) {
        const filePath = path.join(this.dataDir, fileName);
        if (!fs.existsSync(filePath)) {
            return [];
        }
        const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        if (data === null || typeof data !== 'object' || Array.isArray(data)) {
            throw new Error(`Unexpected content in ${filePath}`);
        }
        const rows = [];
        for (const [date, list] of Object.entries(data)) {
            if (!DatedEvent.isValidDate(date) || !Array.isArray(list)) {
                continue;
            }
            for (const entry of list) {
                if (!Array.isArray(entry) || typeof entry[1] !== 'string' || entry[1].trim() === '') {
                    continue;
                }
                const score = typeof entry[0] === 'number' && Number.isFinite(entry[0]) ? entry[0] : 0;
                const extra = typeof entry[2] === 'string' ? entry[2] : '';
                rows.push([date, entry[1].trim(), score, extra.trim()]);
            }
        }
        return rows;
    }
}

module.exports = MigrateHistoricalEventsUseCase;
