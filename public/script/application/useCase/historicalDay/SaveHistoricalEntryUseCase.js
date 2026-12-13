const {assertHistoricalDate} = require('./assertHistoricalDate.js');

const isNumber = (value) => typeof value === 'number' && Number.isFinite(value);
const isText = (value) => typeof value === 'string' && value.trim() !== '';

class SaveHistoricalEntryUseCase {

    /**
     * @param {HistoricalDayRepository} historicalDayRepository
     * @param {() => Date} now
     */
    constructor(historicalDayRepository, now = () => new Date()) {
        this.historicalDayRepository = historicalDayRepository;
        this.now = now;
        this.converters = {
            meteo: (value) => this.meteo(value),
            evenements: (value) => this.evenements(value),
            films: (value) => this.films(value),
            hits: (value) => this.hit(value),
        };
    }

    /**
     * @param {{date: string, category: string, value: *}} payload
     * @returns {object} manifest
     */
    execute({date, category, value} = {}) {
        assertHistoricalDate(date, this.now());
        if (!Object.prototype.hasOwnProperty.call(this.converters, category)) {
            throw new Error(`Invalid category: ${category}`);
        }
        const positional = value === null || value === undefined ? null : this.converters[category](value);
        return this.historicalDayRepository.writeEntry(category, date, positional);
    }

    meteo(value) {
        const {tmin, tmax, resume} = value;
        if (!isNumber(tmin)) {
            throw new Error('Invalid tmin');
        }
        if (!isNumber(tmax)) {
            throw new Error('Invalid tmax');
        }
        if (tmin > tmax) {
            throw new Error('Invalid temperatures: tmin above tmax');
        }
        if (!isText(resume)) {
            throw new Error('Invalid resume');
        }
        let {precipitations} = value;
        if (precipitations === undefined || precipitations === '') {
            precipitations = null;
        }
        if (precipitations !== null && (!isNumber(precipitations) || precipitations < 0)) {
            throw new Error('Invalid precipitations');
        }
        return [tmin, tmax, resume.trim(), precipitations];
    }

    evenements(value) {
        const list = this.list(value, 'evenements');
        return list.map(({score = 0, texte} = {}) => {
            if (!isNumber(score)) {
                throw new Error('Invalid evenement score');
            }
            if (!isText(texte)) {
                throw new Error('Invalid evenement texte');
            }
            return [score, texte.trim()];
        });
    }

    films(value) {
        const list = this.list(value, 'films');
        return list.map(({score = 0, titre, realisateurs} = {}) => {
            if (!isNumber(score)) {
                throw new Error('Invalid film score');
            }
            if (!isText(titre)) {
                throw new Error('Invalid film titre');
            }
            if (realisateurs !== undefined && realisateurs !== null && typeof realisateurs !== 'string') {
                throw new Error('Invalid film realisateurs');
            }
            return [score, titre.trim(), (realisateurs ?? '').trim()];
        });
    }

    hit({artiste, titre}) {
        if (!isText(artiste)) {
            throw new Error('Invalid hit artiste');
        }
        if (!isText(titre)) {
            throw new Error('Invalid hit titre');
        }
        return [artiste.trim(), titre.trim()];
    }

    list(value, name) {
        if (!Array.isArray(value)) {
            throw new Error(`Invalid ${name}`);
        }
        return value;
    }
}

module.exports = SaveHistoricalEntryUseCase;
