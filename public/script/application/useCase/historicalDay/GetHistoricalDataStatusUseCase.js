class GetHistoricalDataStatusUseCase {

    /**
     * @param {{readManifest: () => object|null}} historicalDayRepository
     */
    constructor(historicalDayRepository) {
        this.historicalDayRepository = historicalDayRepository;
    }

    /**
     * @returns {{imported: boolean, manifest: object|null}}
     */
    execute() {
        const manifest = this.historicalDayRepository.readManifest();
        return {imported: manifest !== null, manifest};
    }
}

module.exports = GetHistoricalDataStatusUseCase;
