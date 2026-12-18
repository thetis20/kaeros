class DeleteThemeUseCase {

    /**
     * @param {ThemeRepository} themeRepository
     * @param {?{execute: (candidates: (?string)[]) => Promise<void>}} removeUnusedThemeMediaUseCase
     */
    constructor(themeRepository, removeUnusedThemeMediaUseCase = null) {
        this.themeRepository = themeRepository;
        this.removeUnusedThemeMediaUseCase = removeUnusedThemeMediaUseCase;
    }

    /**
     * @param {string} id
     */
    async execute(id) {
        const theme = this.removeUnusedThemeMediaUseCase ? await this.themeRepository.getById(id) : null;

        await this.themeRepository.delete(id);

        if (theme) {
            try {
                await this.removeUnusedThemeMediaUseCase.execute([theme.imageBackground, theme.dubbingBackground]);
            } catch (error) {
                console.error('Theme media cleanup failed', error);
            }
        }
    }
}

module.exports = DeleteThemeUseCase;
