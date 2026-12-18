const fs = require('fs');
const os = require('os');
const path = require('path');
const FsWorkflowMediaStorage = require('../FsWorkflowMediaStorage');

describe('FsWorkflowMediaStorage', () => {
    let root;
    let storage;

    beforeEach(async () => {
        root = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'workflow-media-'));
        storage = new FsWorkflowMediaStorage((workflowId) => path.join(root, workflowId));
    });

    afterEach(async () => {
        await fs.promises.rm(root, {recursive: true, force: true});
    });

    async function touch(relative) {
        const file = path.join(root, relative);
        await fs.promises.mkdir(path.dirname(file), {recursive: true});
        await fs.promises.writeFile(file, '');
        return file;
    }

    it('deletes unreferenced files and emptied folders, keeps the referenced ones', async () => {
        const kept = await touch('w1/clip.mp4');
        await touch('w1/old.mp4');
        await touch('w1/sub/gone.png');
        await touch('w2/other.mp4');

        await storage.sweep('w1', [kept, null]);

        expect(await fs.promises.readdir(path.join(root, 'w1'))).toEqual(['clip.mp4']);
        expect(await fs.promises.readdir(path.join(root, 'w2'))).toEqual(['other.mp4']);
    });

    it('removes the whole folder when nothing is kept', async () => {
        await touch('w1/a.mp4');
        await touch('w1/sub/b.png');

        await storage.sweep('w1', []);

        expect(fs.existsSync(path.join(root, 'w1'))).toBe(false);
    });

    it('does nothing for a workflow without a media folder', async () => {
        await expect(storage.sweep('missing', [])).resolves.toBeUndefined();
    });
});
