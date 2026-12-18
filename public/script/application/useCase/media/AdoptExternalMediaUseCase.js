const path = require('path');

const MEDIA_STEP_TYPES = ['image', 'video', 'dubbing-video'];

class AdoptExternalMediaUseCase {

    /**
     * @param {{getAll: Function, update: Function}} trackRepository
     * @param {{getAll: Function}} workflowRepository
     * @param {{getByWorkflowId: Function, update: Function}} stepRepository
     * @param {{getAll: Function, update: Function}} themeRepository
     * @param {import('../../port/ManagedMediaFiles')} managedMediaFiles
     */
    constructor(trackRepository, workflowRepository, stepRepository, themeRepository, managedMediaFiles) {
        this.trackRepository = trackRepository;
        this.workflowRepository = workflowRepository;
        this.stepRepository = stepRepository;
        this.themeRepository = themeRepository;
        this.managedMediaFiles = managedMediaFiles;
    }

    /**
     * Copies into the app every file still referenced from outside it.
     *
     * @returns {Promise<number>} number of files copied
     */
    async execute() {
        let adopted = 0;

        const adopt = async (entity, field, folder, baseName) => {
            const current = entity[field];
            const next = await this.managedMediaFiles.adopt(current, folder, baseName);
            if (next === current) return false;
            entity[field] = next;
            adopted++;
            return true;
        };

        const guarded = async (label, work) => {
            try {
                await work();
            } catch (err) {
                console.error(`Adopting external media failed for ${label}:`, err);
            }
        };

        for (const track of await this.trackRepository.getAll()) {
            await guarded(`track ${track.id}`, async () => {
                if (await adopt(track, 'src', 'tracks', track.id)) {
                    await this.trackRepository.update(track.id, track);
                }
            });
        }

        for (const workflow of await this.workflowRepository.getAll()) {
            const folder = path.join('media', workflow.id);
            for (const step of await this.stepRepository.getByWorkflowId(workflow.id)) {
                if (!MEDIA_STEP_TYPES.includes(step.type)) continue;
                await guarded(`step ${step.id}`, async () => {
                    const srcChanged = await adopt(step, 'src', folder, step.id);
                    const revealChanged = await adopt(step, 'revealSrc', folder, `${step.id}-reveal`);
                    if (srcChanged || revealChanged) {
                        await this.stepRepository.update(workflow.id, step.id, step);
                    }
                });
            }
        }

        for (const theme of await this.themeRepository.getAll()) {
            await guarded(`theme ${theme.id}`, async () => {
                const imageChanged = await adopt(theme, 'imageBackground', 'themes', `${theme.id}-imageBackground`);
                const dubbingChanged = await adopt(theme, 'dubbingBackground', 'themes', `${theme.id}-dubbingBackground`);
                if (imageChanged || dubbingChanged) {
                    await this.themeRepository.update(theme.id, theme);
                }
            });
        }

        return adopted;
    }
}

module.exports = AdoptExternalMediaUseCase;
