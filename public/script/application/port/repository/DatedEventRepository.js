class DatedEventRepository {

    /**
     * @returns {boolean} true when the storage already exists, even if it is unreadable
     */
    exists() {
        throw new Error("Not implemented");
    }

    /**
     * @returns {object[]} every stored event, in storage order; never mutate the result
     */
    getAll() {
        throw new Error("Not implemented");
    }

    /**
     * @param {object[]} events complete replacement of the stored events
     * @throws when the existing storage is unreadable, so that it is never overwritten
     */
    saveAll(events) {
        throw new Error("Not implemented");
    }

    reset() {
        throw new Error("Not implemented");
    }
}

module.exports = DatedEventRepository;
