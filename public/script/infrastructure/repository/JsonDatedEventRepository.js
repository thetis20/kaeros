const fs = require('fs');
const path = require('path');
const DatedEventRepository = require('../../application/port/repository/DatedEventRepository.js');

const FILE_NAME = 'evenements-dates.json';
const VERSION = 1;
const DATE_FORMAT = /^\d{4}-\d{2}-\d{2}$/;

const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isEvent = (value) => isPlainObject(value)
    && typeof value.id === 'string' && value.id !== ''
    && typeof value.titre === 'string'
    && typeof value.debut === 'string' && DATE_FORMAT.test(value.debut)
    && Array.isArray(value.tags);

class JsonDatedEventRepository extends DatedEventRepository {

    /**
     * @param {string} dataDir
     */
    constructor(dataDir) {
        super();
        this.dataDir = dataDir;
        this.filePath = path.join(dataDir, FILE_NAME);
        this.state = null;
    }

    exists() {
        return fs.existsSync(this.filePath);
    }

    getAll() {
        return this.load().events;
    }

    saveAll(events) {
        const state = this.load();
        if (state.unreadable) {
            throw new Error(`Dated events file is unreadable and was left untouched (${this.filePath}): ${state.unreadable}`);
        }
        const next = [...events];
        fs.mkdirSync(this.dataDir, {recursive: true});
        fs.writeFileSync(`${this.filePath}.tmp`, JSON.stringify({version: VERSION, evenements: next}));
        fs.renameSync(`${this.filePath}.tmp`, this.filePath);
        this.state = {events: next, unreadable: null};
    }

    reset() {
        this.state = null;
    }

    load() {
        if (!this.state) {
            this.state = this.read();
        }
        return this.state;
    }

    read() {
        let raw;
        try {
            raw = fs.readFileSync(this.filePath, 'utf8');
        } catch (error) {
            if (error.code === 'ENOENT') {
                return {events: [], unreadable: null};
            }
            return this.unreadable(error.message);
        }
        let data;
        try {
            data = JSON.parse(raw);
        } catch (error) {
            return this.unreadable(error.message);
        }
        if (!isPlainObject(data) || data.version !== VERSION || !Array.isArray(data.evenements) || !data.evenements.every(isEvent)) {
            return this.unreadable('unexpected content');
        }
        return {events: data.evenements, unreadable: null};
    }

    unreadable(reason) {
        console.warn(`Dated events unavailable (${this.filePath}): ${reason}`);
        return {events: [], unreadable: reason};
    }
}

JsonDatedEventRepository.FILE_NAME = FILE_NAME;

module.exports = JsonDatedEventRepository;
