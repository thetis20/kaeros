class DeleteThemeUseCase {

    /**
     * @param {ThemeRepository} themeRepository
     */
    constructor(themeRepository) {
        this.themeRepository = themeRepository;
    }

    /**
     * @param {string} id
     */
    async execute(id) {
        await this.themeRepository.delete(id);
    }
}

module.exports = DeleteThemeUseCase;
