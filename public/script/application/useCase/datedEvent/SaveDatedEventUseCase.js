const {randomUUID} = require('crypto');
const DatedEvent = require('../../entity/DatedEvent.js');

class SaveDatedEventUseCase {

    /**
     * @param {DatedEventRepository} datedEventRepository
     */
    constructor(datedEventRepository) {
        this.datedEventRepository = datedEventRepository;
    }

    /**
     * @param {object} input event without id to create, with id to update
     * @returns {object} the saved event
     */
    execute(input) {
        if (input === null || typeof input !== 'object' || Array.isArray(input)) {
            throw new Error('Invalid event');
        }
        const events = this.datedEventRepository.getAll();
        const hasId = input.id !== undefined && input.id !== null && input.id !== '';
        if (hasId && typeof input.id !== 'string') {
            throw new Error('Invalid id');
        }

        const index = hasId ? events.findIndex((event) => event.id === input.id) : -1;
        if (hasId && index < 0) {
            throw new Error(`Event not found: ${input.id}`);
        }

        const saved = {...DatedEvent.normalize(input, {
            id: hasId ? input.id : randomUUID(),
            score: index >= 0 ? events[index].score : 0,
        })};

        const next = [...events];
        if (index >= 0) {
            next[index] = saved;
        } else {
            next.push(saved);
        }
        this.datedEventRepository.saveAll(next);
        return saved;
    }
}

module.exports = SaveDatedEventUseCase;
