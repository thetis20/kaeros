const fs = require('fs');
const path = require('path');
const ManagedMediaFiles = require('../../application/port/ManagedMediaFiles.js');
const {SAFE_EXTENSION} = require('../../application/entity/safeExtension.js');

class FsManagedMediaFiles extends ManagedMediaFiles {

    /**
     * @param {string} userDataDir
     * @param {string[]} roots folders the app owns, relative to userDataDir; anything outside belongs to the user
     * @param {() => number} now
     */
    constructor(userDataDir, roots, now = Date.now) {
        super();
        this.userDataDir = userDataDir;
        this.roots = roots.map((root) => path.resolve(userDataDir, root));
        this.now = now;
    }

    isManaged(file) {
        if (typeof file !== 'string' || file === '') return false;
        const resolved = path.resolve(file);
        return this.roots.some((root) => resolved.startsWith(root + path.sep));
    }

    async adopt(file, folder, baseName) {
        if (!file || this.isManaged(file)) return file;
        try {
            if (!(await fs.promises.stat(file)).isFile()) return file;
            const extension = path.extname(file);
            const target = path.join(
                this.userDataDir,
                folder,
                `${baseName}-${this.now()}${SAFE_EXTENSION.test(extension) ? extension : ''}`
            );
            await fs.promises.mkdir(path.dirname(target), {recursive: true});
            await fs.promises.copyFile(file, `${target}.tmp`);
            await fs.promises.rename(`${target}.tmp`, target);
            return target;
        } catch (err) {
            return file;
        }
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
