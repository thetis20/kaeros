const fs = require('fs');
const os = require('os');
const path = require('path');
const FsDubbingCutStorage = require('../FsDubbingCutStorage');

describe('FsDubbingCutStorage', () => {
    let dir;

    beforeEach(async () => {
        dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'dubbing-cuts-'));
    });

    afterEach(async () => {
        await fs.promises.rm(dir, {recursive: true, force: true});
    });

    async function touch(name) {
        await fs.promises.writeFile(path.join(dir, name), '');
    }

    it('deletes the step older cuts and keeps the one in use and other steps cuts', async () => {
        await touch('s1-100.mp4');
        await touch('s1-200.mp4');
        await touch('s1-300.mp4');
        await touch('s10-100.mp4');
        await touch('s2-100.mp4');

        await new FsDubbingCutStorage(dir).removeStale('s1', path.join(dir, 's1-200.mp4'));

        expect((await fs.promises.readdir(dir)).sort()).toEqual(['s1-200.mp4', 's10-100.mp4', 's2-100.mp4']);
    });

    it('deletes every cut of the step when it keeps none', async () => {
        await touch('s1-100.mp4');
        await touch('s2-100.mp4');

        await new FsDubbingCutStorage(dir).removeStale('s1', null);

        expect(await fs.promises.readdir(dir)).toEqual(['s2-100.mp4']);
    });

    it('does nothing when the folder does not exist yet', async () => {
        await expect(new FsDubbingCutStorage(path.join(dir, 'missing')).removeStale('s1', null)).resolves.toBeUndefined();
    });
});
