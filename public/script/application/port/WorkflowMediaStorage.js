class WorkflowMediaStorage {

    /**
     * Deletes the files of a workflow's media folder that are not kept, then the emptied folders.
     *
     * @param {string} workflowId
     * @param {string[]} keepPaths files still referenced
     * @returns {Promise<void>}
     */
    sweep(workflowId, keepPaths) {
        throw new Error("Not implemented");
    }
}

module.exports = WorkflowMediaStorage;
