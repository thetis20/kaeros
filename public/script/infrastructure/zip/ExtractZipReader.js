const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const {pipeline} = require('stream/promises');
const yauzl = require('yauzl');

const S_IFMT = 0o170000;
const S_IFLNK = 0o120000;

function openZip(zipPath) {
    return new Promise((resolve, reject) => {
        yauzl.open(zipPath, {lazyEntries: true}, (err, zipfile) => {
            if (err) {
                reject(err);
            } else {
                resolve(zipfile);
            }
        });
    });
}

function openEntryStream(zipfile, entry) {
    return new Promise((resolve, reject) => {
        zipfile.openReadStream(entry, (err, stream) => {
            if (err) {
                reject(err);
            } else {
                resolve(stream);
            }
        });
    });
}

function resolveEntryPath(root, entryName) {
    if (path.isAbsolute(entryName) || path.win32.isAbsolute(entryName) || entryName.startsWith('/')) {
        throw new Error(`Unsafe zip entry (absolute path): ${entryName}`);
    }
    const target = path.resolve(root, entryName);
    const relative = path.relative(root, target);
    if (relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
        throw new Error(`Unsafe zip entry (outside destination): ${entryName}`);
    }
    return target;
}

class ExtractZipReader {
    /**
     * @param {string} zipPath
     * @param {string} destDir
     * @returns {Promise<void>}
     */
    async extract(zipPath, destDir) {
        const root = path.resolve(destDir);
        const zipfile = await openZip(zipPath);

        try {
            await new Promise((resolve, reject) => {
                zipfile.on('error', reject);
                zipfile.on('end', resolve);
                zipfile.on('entry', (entry) => {
                    this.#extractEntry(zipfile, entry, root).then(() => zipfile.readEntry(), reject);
                });
                zipfile.readEntry();
            });
        } finally {
            zipfile.close();
        }
    }

    async #extractEntry(zipfile, entry, root) {
        if (((entry.externalFileAttributes >>> 16) & S_IFMT) === S_IFLNK) {
            throw new Error(`Unsafe zip entry (symlink): ${entry.fileName}`);
        }
        const target = resolveEntryPath(root, entry.fileName);

        if (entry.fileName.endsWith('/')) {
            await fsp.mkdir(target, {recursive: true});
            return;
        }

        await fsp.mkdir(path.dirname(target), {recursive: true});
        const readStream = await openEntryStream(zipfile, entry);
        await pipeline(readStream, fs.createWriteStream(target));
    }
}

module.exports = ExtractZipReader;
