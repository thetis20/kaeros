class DeleteThemeUseCase {

    /**
     * @param {ThemeRepository} themeRepository
     * @param {?{execute: (candidates: (?string)[]) => Promise<void>}} removeUnusedMediaUseCase
     */
    constructor(themeRepository, removeUnusedMediaUseCase = null) {
        this.themeRepository = themeRepository;
        this.removeUnusedMediaUseCase = removeUnusedMediaUseCase;
    }

    /**
     * @param {string} id
     */
    async execute(id) {
        const theme = this.removeUnusedMediaUseCase ? await this.themeRepository.getById(id) : null;

        await this.themeRepository.delete(id);

        if (theme) {
            try {
                await this.removeUnusedMediaUseCase.execute([theme.imageBackground, theme.dubbingBackground]);
            } catch (error) {
                console.error('Theme media cleanup failed', error);
            }
        }
    }
}

module.exports = DeleteThemeUseCase;
