class DeleteDatedEventUseCase {

    /**
     * @param {DatedEventRepository} datedEventRepository
     */
    constructor(datedEventRepository) {
        this.datedEventRepository = datedEventRepository;
    }

    /**
     * @param {string} id
     * @returns {true}
     */
    execute(id) {
        const events = this.datedEventRepository.getAll();
        if (typeof id !== 'string' || !events.some((event) => event.id === id)) {
            throw new Error(`Event not found: ${id}`);
        }
        this.datedEventRepository.saveAll(events.filter((event) => event.id !== id));
        return true;
    }
}

module.exports = DeleteDatedEventUseCase;
