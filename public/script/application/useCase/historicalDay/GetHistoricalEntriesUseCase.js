const {assertHistoricalDate} = require('./assertHistoricalDate.js');

class GetHistoricalEntriesUseCase {

    /**
     * @param {HistoricalDayRepository} historicalDayRepository
     * @param {() => Date} now
     */
    constructor(historicalDayRepository, now = () => new Date()) {
        this.historicalDayRepository = historicalDayRepository;
        this.now = now;
    }

    /**
     * @param {string} date YYYY-MM-DD
     */
    execute(date) {
        assertHistoricalDate(date, this.now());
        return {date, ...this.historicalDayRepository.findEntries(date)};
    }
}

module.exports = GetHistoricalEntriesUseCase;
