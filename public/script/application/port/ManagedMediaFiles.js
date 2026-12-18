class ManagedMediaFiles {

    /**
     * @param {string} file
     * @returns {boolean} whether the file sits in a folder the app copies media into
     */
    isManaged(file) {
        throw new Error("Not implemented");
    }

    /**
     * Copies a user file into the app folder unless it already lives there or cannot be read.
     *
     * @param {?string} file
     * @param {string} folder relative to the app data folder
     * @param {string} baseName file name without extension
     * @returns {Promise<?string>} the path the app should store: the copy, or the file untouched
     */
    adopt(file, folder, baseName) {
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
