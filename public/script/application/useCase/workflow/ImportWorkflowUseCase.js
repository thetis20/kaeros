const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const {randomUUID} = require('crypto');
const Workflow = require('../../entity/Workflow.js');
const StepFactory = require('../../entity/step/StepFactory.js');
const ValidStepUseCase = require('../step/ValidStepUseCase.js');

const FORMAT = 'kaeros-session';
const VERSION = 1;
const MEDIA_TYPES = ['image', 'video', 'dubbing-video'];

class ImportError extends Error {
    constructor(code) {
        super(code);
        this.code = code;
    }
}

class ImportWorkflowUseCase {
    /**
     * @param {{extract: Function}} zipReader
     * @param {{execute: Function}} createWorkflowUseCase
     * @param {{execute: Function}} createStepUseCase
     * @param {{execute: Function}} deleteWorkflowUseCase
     * @param {(workflowId: string) => string} getMediaDir destination directory for the media of a workflow
     * @param {{getAll: Function, create: Function, delete: Function}} [themeRepository]
     */
    constructor(zipReader, createWorkflowUseCase, createStepUseCase, deleteWorkflowUseCase, getMediaDir, themeRepository) {
        this.zipReader = zipReader;
        this.createWorkflowUseCase = createWorkflowUseCase;
        this.createStepUseCase = createStepUseCase;
        this.deleteWorkflowUseCase = deleteWorkflowUseCase;
        this.getMediaDir = getMediaDir;
        this.themeRepository = themeRepository;
        this.validStepUseCase = new ValidStepUseCase();
    }

    /**
     * @param {string} zipPath
     * @returns {Promise<{ok: true, workflowId: string} | {ok: false, error: 'invalid'|'version'|'step'}>}
     */
    async execute(zipPath) {
        const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'kaeros-import-'));
        try {
            try {
                await this.zipReader.extract(zipPath, tmpDir);
            } catch (err) {
                return {ok: false, error: 'invalid'};
            }
            return await this.importFromDir(tmpDir);
        } finally {
            await fs.rm(tmpDir, {recursive: true, force: true}).catch(() => {});
        }
    }

    /**
     * @param {string} tmpDir directory holding session.json and its media/ folder
     * @returns {Promise<{ok: true, workflowId: string} | {ok: false, error: 'invalid'|'version'|'step'}>}
     */
    async importFromDir(tmpDir) {
        const workflowId = randomUUID();
        const mediaDir = this.getMediaDir(workflowId);
        let workflowCreated = false;
        let createdThemeId = null;

        try {
            const manifest = await this._readManifest(tmpDir);

            const copies = [];
            const steps = [];
            for (const data of manifest.steps) {
                steps.push(await this._buildStep(data, tmpDir, mediaDir, copies));
            }

            const themeData = await this._buildTheme(manifest.workflow.theme, tmpDir, mediaDir, copies);

            for (const {from, to} of copies) {
                await fs.mkdir(path.dirname(to), {recursive: true});
                await fs.copyFile(from, to);
            }

            let themeId = null;
            if (themeData && this.themeRepository) {
                const existing = (await this.themeRepository.getAll())
                    .find((theme) => this._sameName(theme.name, themeData.name));
                if (existing) {
                    themeId = existing.id;
                } else {
                    themeId = randomUUID();
                    const now = new Date();
                    await this.themeRepository.create({id: themeId, ...themeData, createdAt: now, updatedAt: now});
                    createdThemeId = themeId;
                }
            }

            const workflow = new Workflow(workflowId, manifest.workflow.name, manifest.workflow.color);
            workflow.themeId = themeId;
            try {
                await this.createWorkflowUseCase.execute(workflow);
            } catch (err) {
                throw new ImportError('invalid');
            }
            workflowCreated = true;

            for (let i = 0; i < steps.length; i++) {
                await this.createStepUseCase.execute(workflowId, steps[i], i - 1);
            }

            return {ok: true, workflowId};
        } catch (err) {
            if (workflowCreated) {
                await this.deleteWorkflowUseCase.execute(workflowId).catch(() => {});
            }
            if (createdThemeId) {
                await this.themeRepository.delete(createdThemeId).catch(() => {});
            }
            await fs.rm(mediaDir, {recursive: true, force: true}).catch(() => {});
            return {ok: false, error: err instanceof ImportError ? err.code : 'invalid'};
        }
    }

    async _readManifest(tmpDir) {
        let manifest;
        try {
            manifest = JSON.parse(await fs.readFile(path.join(tmpDir, 'session.json'), 'utf8'));
        } catch (err) {
            throw new ImportError('invalid');
        }

        if (!manifest || typeof manifest !== 'object' || manifest.format !== FORMAT) {
            throw new ImportError('invalid');
        }
        if (manifest.version !== VERSION) {
            throw new ImportError('version');
        }
        if (!manifest.workflow || typeof manifest.workflow !== 'object' || !Array.isArray(manifest.steps)) {
            throw new ImportError('invalid');
        }
        return manifest;
    }

    _sameName(a, b) {
        return String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();
    }

    async _buildTheme(data, tmpDir, mediaDir, copies) {
        if (data === undefined || data === null) {
            return null;
        }
        if (typeof data !== 'object' || typeof data.name !== 'string' || data.name.trim() === '') {
            throw new ImportError('invalid');
        }
        const stage = async (src) => (src ? this._stageMedia(src, tmpDir, mediaDir, copies) : null);
        return {
            name: data.name.trim(),
            imageBackground: await stage(data.imageBackground),
            dubbingBackground: await stage(data.dubbingBackground),
        };
    }

    async _buildStep(data, tmpDir, mediaDir, copies) {
        if (!data || typeof data !== 'object') {
            throw new ImportError('step');
        }

        const stepData = {...data, id: randomUUID()};
        delete stepData.createdAt;
        delete stepData.updatedAt;

        if (MEDIA_TYPES.includes(stepData.type)) {
            stepData.src = await this._stageMedia(stepData.src, tmpDir, mediaDir, copies);
            if (stepData.revealSrc) {
                stepData.revealSrc = await this._stageMedia(stepData.revealSrc, tmpDir, mediaDir, copies);
            }
            if (stepData.cutSrc) {
                stepData.cutSrc = await this._stageMedia(stepData.cutSrc, tmpDir, mediaDir, copies);
            }
        }

        try {
            const step = StepFactory.fromData(stepData);
            if (!step) {
                throw new ImportError('step');
            }
            this.validStepUseCase.execute(step);
            return step;
        } catch (err) {
            throw new ImportError('step');
        }
    }

    async _stageMedia(src, tmpDir, mediaDir, copies) {
        const relative = await this._resolveMedia(src, tmpDir);
        const to = path.join(mediaDir, relative.name);
        if (!copies.some((copy) => copy.to === to)) {
            copies.push({from: relative.from, to});
        }
        return to;
    }

    /**
     * Resolves a manifest src to a real file inside <tmpDir>/media, refusing any escape.
     */
    async _resolveMedia(src, tmpDir) {
        if (typeof src !== 'string' || src === '' || path.isAbsolute(src)) {
            throw new ImportError('invalid');
        }

        const mediaRoot = path.resolve(tmpDir, 'media');
        const resolved = path.resolve(tmpDir, src);
        if (!resolved.startsWith(mediaRoot + path.sep)) {
            throw new ImportError('invalid');
        }

        try {
            const stat = await fs.lstat(resolved);
            if (!stat.isFile()) {
                throw new Error('not a regular file');
            }
            const realRoot = await fs.realpath(mediaRoot);
            const realFile = await fs.realpath(resolved);
            if (!realFile.startsWith(realRoot + path.sep)) {
                throw new Error('escapes media dir');
            }
        } catch (err) {
            throw new ImportError('invalid');
        }

        return {from: resolved, name: path.relative(mediaRoot, resolved)};
    }
}

module.exports = ImportWorkflowUseCase;
