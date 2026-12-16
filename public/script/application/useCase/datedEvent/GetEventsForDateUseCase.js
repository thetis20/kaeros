const {shiftDate} = require('../historicalDay/assertHistoricalDate.js');
const DatedEvent = require('../../entity/DatedEvent.js');

const DAY_MS = 86400000;

const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);

class GetEventsForDateUseCase {

    /**
     * @param {DatedEventRepository} datedEventRepository
     */
    constructor(datedEventRepository) {
        this.datedEventRepository = datedEventRepository;
    }

    /**
     * @param {string} date YYYY-MM-DD
     * @returns {{date: string, enCours: object[], bientot: object[], avant: object[]}}
     */
    execute(date) {
        if (!DatedEvent.isValidDate(date) || shiftDate(date, 0) !== date) {
            throw new Error(`Invalid date: ${date}`);
        }

        const enCours = [];
        const bientot = [];
        const avant = [];
        for (const event of this.datedEventRepository.getAll()) {
            if (date < event.afficherDu || date > event.afficherAu) {
                continue;
            }
            const lastDay = event.fin ?? event.debut;
            if (date < event.debut) {
                bientot.push({...event, jours: daysBetween(date, event.debut)});
            } else if (date > lastDay) {
                avant.push({...event, jours: daysBetween(lastDay, date)});
            } else {
                enCours.push({...event, jours: 0});
            }
        }

        const byScore = (a, b) => b.score - a.score || a.titre.localeCompare(b.titre, 'fr');
        const byProximity = (a, b) => a.jours - b.jours || byScore(a, b);
        return {
            date,
            enCours: enCours.sort(byScore),
            bientot: bientot.sort(byProximity),
            avant: avant.sort(byProximity),
        };
    }
}

module.exports = GetEventsForDateUseCase;
