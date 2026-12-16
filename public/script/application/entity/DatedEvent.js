const {shiftDate} = require('../useCase/historicalDay/assertHistoricalDate.js');

const DATE_FORMAT = /^\d{4}-\d{2}-\d{2}$/;
const TIME_FORMAT = /^([01]\d|2[0-3]):[0-5]\d$/;
const MAX_TITLE_LENGTH = 5000;
const MAX_DESCRIPTION_LENGTH = 5000;
const MAX_TAG_LENGTH = 40;

const isBlank = (value) => value === undefined || value === null || (typeof value === 'string' && value.trim() === '');

function isValidDate(value) {
    return typeof value === 'string' && DATE_FORMAT.test(value) && value >= '1000-01-01' && shiftDate(value, 0) === value;
}

class DatedEvent {

    /**
     * @param {object} fields already validated fields, see DatedEvent.normalize
     */
    constructor({id, titre, description, debut, heureDebut, fin, heureFin, afficherDu, afficherAu, tags, score}) {
        this.id = id;
        this.titre = titre;
        this.description = description;
        this.debut = debut;
        this.heureDebut = heureDebut;
        this.fin = fin;
        this.heureFin = heureFin;
        this.afficherDu = afficherDu;
        this.afficherAu = afficherAu;
        this.tags = tags;
        this.score = score;
    }

    /**
     * Validates and cleans raw input. Throws on the first invalid field.
     * @param {object} input
     * @param {{id: string, score?: number}} context id is forced, score is the fallback when input has none
     * @returns {DatedEvent}
     */
    static normalize(input, {id, score = 0}) {
        if (input === null || typeof input !== 'object' || Array.isArray(input)) {
            throw new Error('Invalid event');
        }

        const titre = DatedEvent.text(input.titre, 'titre', MAX_TITLE_LENGTH, true);
        const description = DatedEvent.text(input.description, 'description', MAX_DESCRIPTION_LENGTH, false);

        const debut = DatedEvent.date(input.debut, 'debut', true);
        const heureDebut = DatedEvent.time(input.heureDebut, 'heureDebut');
        const fin = DatedEvent.date(input.fin, 'fin', false);
        const heureFin = DatedEvent.time(input.heureFin, 'heureFin');

        if (fin !== null && fin < debut) {
            throw new Error('Invalid fin: before debut');
        }
        if (heureFin !== null && fin === null) {
            throw new Error('Invalid heureFin: requires fin');
        }
        if (fin === debut && heureDebut !== null && heureFin !== null && heureFin < heureDebut) {
            throw new Error('Invalid heureFin: before heureDebut');
        }

        const lastDay = fin ?? debut;
        const afficherDu = DatedEvent.date(input.afficherDu, 'afficherDu', false) ?? debut;
        const afficherAu = DatedEvent.date(input.afficherAu, 'afficherAu', false) ?? lastDay;
        if (afficherDu > debut) {
            throw new Error('Invalid afficherDu: after debut');
        }
        if (afficherAu < lastDay) {
            throw new Error('Invalid afficherAu: before the end of the event');
        }

        return new DatedEvent({
            id,
            titre,
            description,
            debut,
            heureDebut,
            fin,
            heureFin,
            afficherDu,
            afficherAu,
            tags: DatedEvent.tags(input.tags),
            score: DatedEvent.score(input.score, score),
        });
    }

    static text(value, name, maxLength, required) {
        if (isBlank(value)) {
            if (required) {
                throw new Error(`Invalid ${name}`);
            }
            return '';
        }
        if (typeof value !== 'string' || value.trim().length > maxLength) {
            throw new Error(`Invalid ${name}`);
        }
        return value.trim();
    }

    static date(value, name, required) {
        if (isBlank(value)) {
            if (required) {
                throw new Error(`Invalid ${name}`);
            }
            return null;
        }
        if (!isValidDate(value)) {
            throw new Error(`Invalid ${name}: ${value}`);
        }
        return value;
    }

    static time(value, name) {
        if (isBlank(value)) {
            return null;
        }
        if (typeof value !== 'string' || !TIME_FORMAT.test(value)) {
            throw new Error(`Invalid ${name}: ${value}`);
        }
        return value;
    }

    static tags(value) {
        if (value === undefined || value === null) {
            return [];
        }
        if (!Array.isArray(value)) {
            throw new Error('Invalid tags');
        }
        const seen = new Set();
        const tags = [];
        for (const raw of value) {
            if (typeof raw !== 'string') {
                throw new Error('Invalid tag');
            }
            const tag = raw.trim();
            if (tag === '') {
                continue;
            }
            if (tag.length > MAX_TAG_LENGTH) {
                throw new Error('Invalid tag');
            }
            const key = tag.toLowerCase();
            if (!seen.has(key)) {
                seen.add(key);
                tags.push(tag);
            }
        }
        return tags;
    }

    static score(value, fallback) {
        if (value === undefined || value === null || value === '') {
            return fallback;
        }
        if (typeof value !== 'number' || !Number.isFinite(value)) {
            throw new Error('Invalid score');
        }
        return value;
    }
}

DatedEvent.isValidDate = isValidDate;

module.exports = DatedEvent;
