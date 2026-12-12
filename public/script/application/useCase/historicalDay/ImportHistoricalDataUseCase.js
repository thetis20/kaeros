const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const {randomUUID} = require('crypto');

const FORMAT = 'kaeros-cetait-ici';
const VERSION = 1;
const DATA_FILES = ['meteo-angers.json', 'evenements.json'];
const OPTIONAL_FILES = ['films.json', 'musique.json'];
const MANIFEST_FILE = 'manifest.json';

class ImportError extends Error {
    constructor(code) {
        super(code);
        this.code = code;
    }
}

class ImportHistoricalDataUseCase {
    /**
     * @param {{extract: Function}} zipReader
     * @param {{reset: Function}} historicalDayRepository
     * @param {string} dataDir
     */
    constructor(zipReader, historicalDayRepository, dataDir) {
        this.zipReader = zipReader;
        this.historicalDayRepository = historicalDayRepository;
        this.dataDir = dataDir;
    }

    /**
     * @param {string} zipPath
     * @returns {Promise<{ok: true, manifest: object} | {ok: false, error: 'invalid'|'version'|'generic'}>}
     */
    async execute(zipPath) {
        let tmpDir;
        try {
            tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'kaeros-cetait-ici-'));
            await this._extract(zipPath, tmpDir);
            const manifest = await this._readManifest(tmpDir);
            for (const name of DATA_FILES) {
                await this._assertPlainObject(path.join(tmpDir, name));
            }

            const optional = [];
            const missing = [];
            for (const name of OPTIONAL_FILES) {
                if (await this._exists(path.join(tmpDir, name))) {
                    await this._assertPlainObject(path.join(tmpDir, name));
                    optional.push(name);
                } else {
                    missing.push(name);
                }
            }

            await fs.mkdir(this.dataDir, {recursive: true});
            const names = [...DATA_FILES, ...optional, MANIFEST_FILE];
            for (const name of missing) {
                await fs.rm(path.join(this.dataDir, name), {force: true});
            }
            for (const name of names) {
                const target = path.join(this.dataDir, name);
                await fs.copyFile(path.join(tmpDir, name), `${target}.tmp`);
                await fs.rename(`${target}.tmp`, target);
            }
            this.historicalDayRepository.reset();

            return {ok: true, manifest};
        } catch (err) {
            return {ok: false, error: err instanceof ImportError ? err.code : 'generic'};
        } finally {
            if (tmpDir) {
                await fs.rm(tmpDir, {recursive: true, force: true}).catch(() => {});
            }
        }
    }

    async _extract(zipPath, tmpDir) {
        try {
            await this.zipReader.extract(zipPath, tmpDir);
        } catch (err) {
            throw new ImportError('invalid');
        }
    }

    async _readManifest(tmpDir) {
        const manifest = await this._readJson(path.join(tmpDir, MANIFEST_FILE));
        if (!this._isPlainObject(manifest) || manifest.format !== FORMAT) {
            throw new ImportError('invalid');
        }
        if (manifest.version !== VERSION) {
            throw new ImportError('version');
        }
        return manifest;
    }

    async _assertPlainObject(filePath) {
        if (!this._isPlainObject(await this._readJson(filePath))) {
            throw new ImportError('invalid');
        }
    }

    async _exists(filePath) {
        try {
            await fs.access(filePath);
            return true;
        } catch (err) {
            if (err.code === 'ENOENT') {
                return false;
            }
            throw err;
        }
    }

    async _readJson(filePath) {
        try {
            return JSON.parse(await fs.readFile(filePath, 'utf8'));
        } catch (err) {
            throw new ImportError('invalid');
        }
    }

    _isPlainObject(value) {
        return value !== null && typeof value === 'object' && !Array.isArray(value);
    }
}

module.exports = ImportHistoricalDataUseCase;
