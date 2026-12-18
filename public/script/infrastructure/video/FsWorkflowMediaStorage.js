const fs = require('fs');
const path = require('path');
const WorkflowMediaStorage = require('../../application/port/WorkflowMediaStorage.js');

class FsWorkflowMediaStorage extends WorkflowMediaStorage {

    /**
     * @param {(workflowId: string) => string} getMediaDir same folder ImportWorkflowUseCase copies into
     */
    constructor(getMediaDir) {
        super();
        this.getMediaDir = getMediaDir;
    }

    async sweep(workflowId, keepPaths) {
        const keep = new Set(keepPaths.filter(Boolean).map((p) => path.resolve(p)));
        await this._sweepDir(this.getMediaDir(workflowId), keep);
    }

    /**
     * @returns {Promise<boolean>} whether the folder is now empty and was removed
     */
    async _sweepDir(dir, keep) {
        let entries;
        try {
            entries = await fs.promises.readdir(dir, {withFileTypes: true});
        } catch (error) {
            if (error.code === 'ENOENT') return true;
            throw error;
        }
        let remaining = 0;
        for (const entry of entries) {
            const file = path.join(dir, entry.name);
            if (entry.isDirectory()) {
                if (!(await this._sweepDir(file, keep))) remaining++;
            } else if (keep.has(path.resolve(file))) {
                remaining++;
            } else {
                await fs.promises.rm(file, {force: true});
            }
        }
        if (remaining > 0) return false;
        await fs.promises.rmdir(dir).catch(() => {});
        return true;
    }
}

module.exports = FsWorkflowMediaStorage;
