const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const ArchiverZipWriter = require('../ArchiverZipWriter.js');
const ExtractZipReader = require('../ExtractZipReader.js');

describe('ArchiverZipWriter', () => {
    let base;

    beforeEach(async () => {
        base = await fs.mkdtemp(path.join(os.tmpdir(), 'kaeros-zw-'));
    });

    afterEach(async () => {
        await fs.rm(base, {recursive: true, force: true});
    });

    const extract = async (zipPath) => {
        const dest = path.join(base, 'out');
        await new ExtractZipReader().extract(zipPath, dest);
        return dest;
    };

    it('writes the json entry and the files', async () => {
        const source = path.join(base, 'a.bin');
        await fs.writeFile(source, 'abc');
        const zip = path.join(base, 'a.zip');

        await new ArchiverZipWriter().write(zip, {json: {name: 'session.json', content: '{"a":1}'}, files: [{source, name: 'media/a.bin'}]});

        const dest = await extract(zip);
        expect(await fs.readFile(path.join(dest, 'session.json'), 'utf8')).toBe('{"a":1}');
        expect(await fs.readFile(path.join(dest, 'media/a.bin'), 'utf8')).toBe('abc');
    });

    it('writes several text entries without json', async () => {
        const zip = path.join(base, 'b.zip');

        await new ArchiverZipWriter().write(zip, {
            entries: [{name: 'manifest.json', content: '{}'}, {name: 'sessions/1/session.json', content: '[]'}],
            files: [],
        });

        const dest = await extract(zip);
        expect(await fs.readFile(path.join(dest, 'manifest.json'), 'utf8')).toBe('{}');
        expect(await fs.readFile(path.join(dest, 'sessions/1/session.json'), 'utf8')).toBe('[]');
        await expect(fs.access(`${zip}.tmp`)).rejects.toThrow();
    });
});
