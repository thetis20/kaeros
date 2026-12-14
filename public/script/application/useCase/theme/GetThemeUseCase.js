const Theme = require("../../entity/Theme");

class GetThemeUseCase {

    /**
     * @param {ThemeRepository} themeRepository
     */
    constructor(themeRepository) {
        this.themeRepository = themeRepository;
    }

    /**
     * @param {string|null|undefined} id
     * @returns {Promise<Theme|null>}
     */
    async execute(id) {
        if (!id) return null;
        const t = await this.themeRepository.getById(id);
        if (!t) return null;
        return new Theme(t.id, t.name, t.imageBackground, t.dubbingBackground, t.createdAt, t.updatedAt);
    }
}

module.exports = GetThemeUseCase;
