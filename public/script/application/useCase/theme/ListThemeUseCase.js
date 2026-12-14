const Theme = require("../../entity/Theme");

class ListThemeUseCase {

    /**
     * @param {ThemeRepository} themeRepository
     */
    constructor(themeRepository) {
        this.themeRepository = themeRepository;
    }

    /**
     * @returns {Promise<Theme[]>}
     */
    async execute() {
        const themes = await this.themeRepository.getAll();
        return themes.map(t => new Theme(t.id, t.name, t.imageBackground, t.dubbingBackground, t.createdAt, t.updatedAt));
    }
}

module.exports = ListThemeUseCase;
