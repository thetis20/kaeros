class DubbingCutStorage {

    /**
     * Deletes the cut files produced for a step, except the one it still uses.
     *
     * @param {string} stepId
     * @param {?string} keepPath cut file the saved step references
     * @returns {Promise<void>}
     */
    removeStale(stepId, keepPath) {
        throw new Error("Not implemented");
    }
}

module.exports = DubbingCutStorage;
