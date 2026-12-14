const {v4: uuidv4} = require('uuid');
const Theme = require("../../entity/Theme");

class SaveThemeUseCase {

    /**
     * @param {ThemeRepository} themeRepository
     */
    constructor(themeRepository) {
        this.themeRepository = themeRepository;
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
        if (!existing) {
            const created = new Theme(theme.id || uuidv4(), name, theme.imageBackground, theme.dubbingBackground);
            await this.themeRepository.create(created);
            return created;
        }

        const updated = new Theme(existing.id, name, theme.imageBackground, theme.dubbingBackground, existing.createdAt, new Date());
        await this.themeRepository.update(updated.id, updated);
        return updated;
    }
}

module.exports = SaveThemeUseCase;
