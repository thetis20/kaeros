const fs = require('fs');
const path = require('path');
const ManagedMediaFiles = require('../../application/port/ManagedMediaFiles.js');

class FsManagedMediaFiles extends ManagedMediaFiles {

    /**
     * @param {string[]} roots folders the app owns; anything outside belongs to the user
     */
    constructor(roots) {
        super();
        this.roots = roots.map((root) => path.resolve(root));
    }

    isManaged(file) {
        if (typeof file !== 'string' || file === '') return false;
        const resolved = path.resolve(file);
        return this.roots.some((root) => resolved.startsWith(root + path.sep));
    }

    async remove(file) {
        if (!this.isManaged(file)) return;
        await fs.promises.rm(file, {force: true});
        const dir = path.dirname(path.resolve(file));
        if (!this.roots.includes(dir)) {
            await fs.promises.rmdir(dir).catch(() => {});
        }
    }
}

module.exports = FsManagedMediaFiles;
