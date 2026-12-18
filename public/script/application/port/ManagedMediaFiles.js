class ManagedMediaFiles {

    /**
     * @param {string} file
     * @returns {boolean} whether the file sits in a folder the app copies media into
     */
    isManaged(file) {
        throw new Error("Not implemented");
    }

    /**
     * Deletes the file, then its folder when that one is left empty.
     *
     * @param {string} file
     * @returns {Promise<void>}
     */
    remove(file) {
        throw new Error("Not implemented");
    }
}

module.exports = ManagedMediaFiles;
