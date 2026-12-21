const fs = require('fs');
const {ZipArchive} = require('archiver');

class ArchiverZipWriter {
    /**
     * Writes a zip (store, no recompression) to destPath, atomically via a .tmp file.
     * @param {string} destPath
     * @param {{json?: {name: string, content: string}, entries?: {name: string, content: string}[], files: {source: string, name: string}[]}} content
     * @returns {Promise<void>}
     */
    async write(destPath, {json, entries = [], files = []}) {
        const tmpPath = `${destPath}.tmp`;
        try {
            await new Promise((resolve, reject) => {
                const output = fs.createWriteStream(tmpPath);
                const archive = new ZipArchive({zlib: {level: 0}, store: true});
                output.on('close', resolve);
                output.on('error', reject);
                archive.on('error', reject);
                archive.pipe(output);
                for (const entry of json ? [json, ...entries] : entries) {
                    archive.append(entry.content, {name: entry.name});
                }
                for (const file of files) {
                    archive.file(file.source, {name: file.name});
                }
                archive.finalize().catch(reject);
            });
            await fs.promises.rename(tmpPath, destPath);
        } catch (err) {
            await fs.promises.rm(tmpPath, {force: true});
            throw err;
        }
    }
}

module.exports = ArchiverZipWriter;
