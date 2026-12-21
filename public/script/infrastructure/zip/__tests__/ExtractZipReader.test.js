const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const ExtractZipReader = require('../ExtractZipReader.js');

function buildStoredZip(entries) {
    const locals = [];
    const centrals = [];
    let offset = 0;
    for (const {name, content = '', mode = 0o100644} of entries) {
        const nameBuf = Buffer.from(name);
        const data = Buffer.from(content);
        const crc = zlib.crc32(data);

        const local = Buffer.alloc(30);
        local.writeUInt32LE(0x04034b50, 0);
        local.writeUInt16LE(10, 4);
        local.writeUInt32LE(crc, 14);
        local.writeUInt32LE(data.length, 18);
        local.writeUInt32LE(data.length, 22);
        local.writeUInt16LE(nameBuf.length, 26);
        locals.push(local, nameBuf, data);

        const central = Buffer.alloc(46);
        central.writeUInt32LE(0x02014b50, 0);
        central.writeUInt16LE(0x031e, 4);
        central.writeUInt16LE(10, 6);
        central.writeUInt32LE(crc, 16);
        central.writeUInt32LE(data.length, 20);
        central.writeUInt32LE(data.length, 24);
        central.writeUInt16LE(nameBuf.length, 28);
        central.writeUInt32LE((mode << 16) >>> 0, 38);
        central.writeUInt32LE(offset, 42);
        centrals.push(central, nameBuf);

        offset += local.length + nameBuf.length + data.length;
    }
    const centralBuf = Buffer.concat(centrals);
    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0);
    eocd.writeUInt16LE(entries.length, 8);
    eocd.writeUInt16LE(entries.length, 10);
    eocd.writeUInt32LE(centralBuf.length, 12);
    eocd.writeUInt32LE(offset, 16);
    return Buffer.concat([...locals, centralBuf, eocd]);
}

describe('ExtractZipReader', () => {
    let base;
    let dest;
    const reader = new ExtractZipReader();

    beforeEach(async () => {
        base = await fs.mkdtemp(path.join(os.tmpdir(), 'kaeros-extract-'));
        dest = path.join(base, 'dest');
        await fs.mkdir(dest);
    });

    afterEach(async () => {
        await fs.rm(base, {recursive: true, force: true});
    });

    async function writeZip(entries) {
        const zipPath = path.join(base, 'test.zip');
        await fs.writeFile(zipPath, buildStoredZip(entries));
        return zipPath;
    }

    it('extracts files and nested directories', async () => {
        const zipPath = await writeZip([
            {name: 'a/', mode: 0o040755},
            {name: 'a/b/c.txt', content: 'deep'},
            {name: 'root.txt', content: 'top'},
        ]);

        await reader.extract(zipPath, dest);

        expect(await fs.readFile(path.join(dest, 'a/b/c.txt'), 'utf8')).toBe('deep');
        expect(await fs.readFile(path.join(dest, 'root.txt'), 'utf8')).toBe('top');
        expect((await fs.stat(path.join(dest, 'a'))).isDirectory()).toBe(true);
    });

    it('rejects an entry escaping the destination and writes nothing outside', async () => {
        const zipPath = await writeZip([{name: '../evil.txt', content: 'x'}]);

        await expect(reader.extract(zipPath, dest)).rejects.toThrow();

        await expect(fs.access(path.join(base, 'evil.txt'))).rejects.toThrow();
    });

    it('rejects an absolute entry name', async () => {
        const target = path.join(base, 'abs.txt');
        const zipPath = await writeZip([{name: target, content: 'x'}]);

        await expect(reader.extract(zipPath, dest)).rejects.toThrow();

        await expect(fs.access(target)).rejects.toThrow();
    });

    it('rejects a symlink entry', async () => {
        const zipPath = await writeZip([{name: 'link', content: '/etc/passwd', mode: 0o120777}]);

        await expect(reader.extract(zipPath, dest)).rejects.toThrow(/symlink/);

        await expect(fs.lstat(path.join(dest, 'link'))).rejects.toThrow();
    });
});
