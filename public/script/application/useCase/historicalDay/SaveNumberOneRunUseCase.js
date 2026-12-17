const {assertHistoricalDate, shiftDate} = require('./assertHistoricalDate.js');
const {groupRuns} = require('./numberOneRuns.js');

const WEEK = 7;
const MAX_WEEKS = 10000;

const isText = (value) => typeof value === 'string' && value.trim() !== '';

class SaveNumberOneRunUseCase {

    /**
     * @param {HistoricalDayRepository} historicalDayRepository
     * @param {() => Date} now
     */
    constructor(historicalDayRepository, now = () => new Date()) {
        this.historicalDayRepository = historicalDayRepository;
        this.now = now;
    }

    /**
     * @param {{date: string, editing?: boolean, value: {artiste: string, titre: string, semaines: number, trackId?: string|null}|null}} payload
     * @returns {{manifest: object}|{conflict: {date: string, artiste: string, titre: string}}}
     */
    execute({date, editing = false, value} = {}) {
        assertHistoricalDate(date, this.now());
        const entries = this.historicalDayRepository.findNumerosUn();
        const deleting = value === null || value === undefined;

        let run = null;
        if (editing || deleting) {
            run = groupRuns(entries).find((candidate) => candidate.date === date);
            if (!run) {
                throw new Error(`Number one run not found: ${date}`);
            }
        }
        if (deleting) {
            return this.write(Object.fromEntries(run.dates.map((runDate) => [runDate, null])));
        }

        const {artiste, titre, semaines, trackId = null} = value;
        if (!isText(artiste)) {
            throw new Error('Invalid artiste');
        }
        if (!isText(titre)) {
            throw new Error('Invalid titre');
        }
        if (trackId !== null && !isText(trackId)) {
            throw new Error('Invalid trackId');
        }
        if (!Number.isInteger(semaines) || semaines < 1 || semaines > MAX_WEEKS) {
            throw new Error('Invalid semaines');
        }

        const kept = run ? run.dates.slice(0, semaines) : [];
        const last = kept.length > 0 ? kept[kept.length - 1] : shiftDate(date, -WEEK);
        const missing = semaines - kept.length;
        assertHistoricalDate(shiftDate(last, WEEK * missing), this.now());
        const added = Array.from({length: missing}, (unused, index) => shiftDate(last, WEEK * (index + 1)));

        const conflict = this.findConflict(entries, run, added);
        if (conflict) {
            return {conflict};
        }

        const changes = Object.fromEntries((run ? run.dates.slice(semaines) : []).map((runDate) => [runDate, null]));
        for (const keptDate of [...kept, ...added]) {
            changes[keptDate] = trackId === null ? [artiste.trim(), titre.trim()] : [artiste.trim(), titre.trim(), trackId];
        }
        return this.write(changes);
    }

    findConflict(entries, run, added) {
        if (added.length === 0) {
            return null;
        }
        const own = new Set(run ? run.dates : []);
        const start = added[0];
        const end = shiftDate(added[added.length - 1], WEEK - 1);
        const found = entries.find((entry) => !own.has(entry.date) && entry.date >= start && entry.date <= end);
        return found ? {date: found.date, artiste: found.artiste, titre: found.titre} : null;
    }

    write(changes) {
        return {manifest: this.historicalDayRepository.writeEntries('hits', changes)};
    }
}

module.exports = SaveNumberOneRunUseCase;
