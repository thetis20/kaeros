const fs = require('fs');
const os = require('os');
const path = require('path');
const FsManagedMediaFiles = require('../FsManagedMediaFiles');

describe('FsManagedMediaFiles', () => {
    let root;
    let outside;
    let files;

    beforeEach(async () => {
        root = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'managed-'));
        outside = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'user-'));
        files = new FsManagedMediaFiles([path.join(root, 'themes'), path.join(root, 'media')]);
    });

    afterEach(async () => {
        await fs.promises.rm(root, {recursive: true, force: true});
        await fs.promises.rm(outside, {recursive: true, force: true});
    });

    async function touch(file) {
        await fs.promises.mkdir(path.dirname(file), {recursive: true});
        await fs.promises.writeFile(file, '');
        return file;
    }

    it('tells app folders from user files, including look-alike prefixes', () => {
        expect(files.isManaged(path.join(root, 'themes', 'a.png'))).toBe(true);
        expect(files.isManaged(path.join(root, 'themes-old', 'a.png'))).toBe(false);
        expect(files.isManaged(path.join(outside, 'a.png'))).toBe(false);
        expect(files.isManaged(null)).toBe(false);
    });

    it('removes a managed file and its emptied workflow folder, keeping the root', async () => {
        const inWorkflow = await touch(path.join(root, 'media', 'w1', 'bg.png'));
        const inThemes = await touch(path.join(root, 'themes', 'a.png'));

        await files.remove(inWorkflow);
        await files.remove(inThemes);

        expect(fs.existsSync(path.join(root, 'media', 'w1'))).toBe(false);
        expect(fs.existsSync(path.join(root, 'media'))).toBe(true);
        expect(fs.existsSync(path.join(root, 'themes'))).toBe(true);
    });

    it('refuses to remove a file outside the app folders', async () => {
        const userFile = await touch(path.join(outside, 'bg.png'));

        await files.remove(userFile);

        expect(fs.existsSync(userFile)).toBe(true);
    });
});
