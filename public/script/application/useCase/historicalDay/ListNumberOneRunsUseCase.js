const {groupRuns} = require('./numberOneRuns.js');

class ListNumberOneRunsUseCase {

    /**
     * @param {HistoricalDayRepository} historicalDayRepository
     */
    constructor(historicalDayRepository) {
        this.historicalDayRepository = historicalDayRepository;
    }

    /**
     * @returns {{date: string, artiste: string, titre: string, semaines: number, trackId: string|null}[]} by date ascending
     */
    execute() {
        return groupRuns(this.historicalDayRepository.findNumerosUn())
            .map(({date, artiste, titre, semaines, trackId}) => ({date, artiste, titre, semaines, trackId}));
    }
}

module.exports = ListNumberOneRunsUseCase;
