const path = require('path');
const {sourcesFromStep} = require('../../entity/step/stepMediaSources.js');

const FORMAT = 'kaeros-session';
const VERSION = 1;

class ExportWorkflowUseCase {
    /**
     * @param {{execute: Function}} listWorkflowUseCase
     * @param {{execute: Function}} listStepByWorkflowUseCase
     * @param {{execute: Function}} checkMediaFilesUseCase
     * @param {{write: Function}} zipWriter
     * @param {() => string} getAppVersion
     */
    constructor(listWorkflowUseCase, listStepByWorkflowUseCase, checkMediaFilesUseCase, zipWriter, getAppVersion = () => undefined) {
        this.listWorkflowUseCase = listWorkflowUseCase;
        this.listStepByWorkflowUseCase = listStepByWorkflowUseCase;
        this.checkMediaFilesUseCase = checkMediaFilesUseCase;
        this.zipWriter = zipWriter;
        this.getAppVersion = getAppVersion;
    }

    /**
     * @param {string} workflowId
     * @param {string} destZipPath
     * @returns {Promise<{ok: true, path: string} | {ok: false, issues: object[]} | {ok: false, error: string}>}
     */
    async execute(workflowId, destZipPath) {
        const built = await this.build(workflowId);
        if (!built.ok) {
            return built;
        }

        try {
            await this.zipWriter.write(destZipPath, {
                json: {name: 'session.json', content: JSON.stringify(built.manifest, null, 2)},
                files: built.files,
            });
        } catch (err) {
            return {ok: false, error: 'write'};
        }

        return {ok: true, path: destZipPath};
    }

    /**
     * @param {string} workflowId
     * @returns {Promise<{ok: true, manifest: object, files: {source: string, name: string}[]} | {ok: false, issues: object[]} | {ok: false, error: 'not-found'}>}
     */
    async build(workflowId) {
        const workflows = await this.listWorkflowUseCase.execute();
        const workflow = workflows.find((w) => w.id === workflowId);
        if (!workflow) {
            return {ok: false, error: 'not-found'};
        }

        const steps = await this.listStepByWorkflowUseCase.execute(workflowId);

        const items = steps.flatMap(sourcesFromStep);
        const results = await this.checkMediaFilesUseCase.execute(items);
        const issues = results.filter((result) => result.code !== 'ok');
        if (issues.length > 0) {
            return {ok: false, issues};
        }

        const relativeBySource = new Map();
        const files = [];
        const manifestSteps = steps.map((step) => {
            const data = JSON.parse(JSON.stringify(step));
            delete data.id;
            delete data.createdAt;
            delete data.updatedAt;
            if (sourcesFromStep(step).length === 0) {
                return data;
            }
            const relativeFor = (source) => {
                if (!relativeBySource.has(source)) {
                    const name = `media/${relativeBySource.size + 1}-${path.basename(source)}`;
                    relativeBySource.set(source, name);
                    files.push({source, name});
                }
                return relativeBySource.get(source);
            };
            data.src = relativeFor(step.src);
            if (step.revealSrc) {
                data.revealSrc = relativeFor(step.revealSrc);
            }
            return data;
        });

        const manifest = {
            format: FORMAT,
            version: VERSION,
            appVersion: this.getAppVersion(),
            exportedAt: new Date().toISOString(),
            workflow: {name: workflow.name, color: workflow.color},
            steps: manifestSteps,
        };

        return {ok: true, manifest, files};
    }
}

ExportWorkflowUseCase.FORMAT = FORMAT;
ExportWorkflowUseCase.VERSION = VERSION;

module.exports = ExportWorkflowUseCase;
