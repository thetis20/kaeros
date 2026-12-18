const {v4: uuidv4} = require('uuid');
const Theme = require("../../entity/Theme");

class SaveThemeUseCase {

    /**
     * @param {ThemeRepository} themeRepository
     * @param {?{execute: (candidates: (?string)[]) => Promise<void>}} removeUnusedMediaUseCase
     * @param {?import('../../port/ManagedMediaFiles')} mediaFiles
     */
    constructor(themeRepository, removeUnusedMediaUseCase = null, mediaFiles = null) {
        this.themeRepository = themeRepository;
        this.removeUnusedMediaUseCase = removeUnusedMediaUseCase;
        this.mediaFiles = mediaFiles;
    }

    /**
     * @param {{id?: string, name: string, imageBackground?: string|null, dubbingBackground?: string|null}} theme
     * @returns {Promise<Theme>}
     */
    async execute(theme) {
        const name = typeof theme?.name === 'string' ? theme.name.trim() : '';
        if (!name) {
            throw new Error("Theme name is required");
        }

        const existing = theme.id ? await this.themeRepository.getById(theme.id) : null;
        const id = existing ? existing.id : (theme.id || uuidv4());
        const imageBackground = await this.adopt(theme.imageBackground, `${id}-imageBackground`);
        const dubbingBackground = await this.adopt(theme.dubbingBackground, `${id}-dubbingBackground`);

        if (!existing) {
            const created = new Theme(id, name, imageBackground, dubbingBackground);
            await this.themeRepository.create(created);
            return created;
        }

        const updated = new Theme(id, name, imageBackground, dubbingBackground, existing.createdAt, new Date());
        await this.themeRepository.update(updated.id, updated);

        const replaced = [existing.imageBackground, existing.dubbingBackground]
            .filter((file) => file && file !== updated.imageBackground && file !== updated.dubbingBackground);
        if (this.removeUnusedMediaUseCase && replaced.length > 0) {
            try {
                await this.removeUnusedMediaUseCase.execute(replaced);
            } catch (error) {
                console.error('Theme media cleanup failed', error);
            }
        }
        return updated;
    }

    async adopt(file, baseName) {
        return this.mediaFiles ? this.mediaFiles.adopt(file, 'themes', baseName) : file;
    }
}

module.exports = SaveThemeUseCase;
