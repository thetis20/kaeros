const fs = require('fs');
const path = require('path');
const DubbingCutStorage = require('../../application/port/DubbingCutStorage.js');

function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

class FsDubbingCutStorage extends DubbingCutStorage {

    /**
     * @param {string} dir folder CutDubbingVideoUseCase writes into
     */
    constructor(dir) {
        super();
        this.dir = dir;
    }

    async removeStale(stepId, keepPath) {
        let names;
        try {
            names = await fs.promises.readdir(this.dir);
        } catch (error) {
            if (error.code === 'ENOENT') return;
            throw error;
        }
        const pattern = new RegExp(`^${escapeRegExp(stepId)}-\\d+\\.mp4$`);
        const keep = keepPath ? path.resolve(keepPath) : null;
        await Promise.all(names
            .filter((name) => pattern.test(name))
            .map((name) => path.join(this.dir, name))
            .filter((file) => path.resolve(file) !== keep)
            .map((file) => fs.promises.rm(file, {force: true})));
    }
}

module.exports = FsDubbingCutStorage;
