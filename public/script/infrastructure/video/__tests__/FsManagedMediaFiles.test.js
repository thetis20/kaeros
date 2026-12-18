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
        files = new FsManagedMediaFiles(root, ['themes', 'media'], () => 1234);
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

    describe('adopt', () => {
        async function userFile(name, content = 'data') {
            const file = path.join(outside, name);
            await fs.promises.writeFile(file, content);
            return file;
        }

        it('copies an external file into the folder under a timestamped name', async () => {
            const source = await userFile('song.mp3', 'audio');

            const copy = await files.adopt(source, path.join('media', 'w1'), 's1');

            expect(copy).toBe(path.join(root, 'media', 'w1', 's1-1234.mp3'));
            expect(await fs.promises.readFile(copy, 'utf8')).toBe('audio');
            expect(fs.existsSync(source)).toBe(true);
            expect(fs.existsSync(`${copy}.tmp`)).toBe(false);
        });

        it('returns an already managed file as is', async () => {
            const managed = await touch(path.join(root, 'themes', 'a.png'));

            expect(await files.adopt(managed, 'themes', 'x')).toBe(managed);
            expect(fs.readdirSync(path.join(root, 'themes'))).toEqual(['a.png']);
        });

        it('returns a missing source, a folder or an empty value as is', async () => {
            const missing = path.join(outside, 'gone.mp3');

            expect(await files.adopt(missing, 'tracks', 't1')).toBe(missing);
            expect(await files.adopt(outside, 'tracks', 't1')).toBe(outside);
            expect(await files.adopt(null, 'tracks', 't1')).toBeNull();
            expect(await files.adopt('', 'tracks', 't1')).toBe('');
            expect(fs.existsSync(path.join(root, 'tracks'))).toBe(false);
        });

        it('drops an unsafe extension', async () => {
            const source = await userFile('weird.m p3!');

            const copy = await files.adopt(source, 'tracks', 't1');

            expect(copy).toBe(path.join(root, 'tracks', 't1-1234'));
        });
    });

    it('refuses to remove a file outside the app folders', async () => {
        const userFile = await touch(path.join(outside, 'bg.png'));

        await files.remove(userFile);

        expect(fs.existsSync(userFile)).toBe(true);
    });
});
