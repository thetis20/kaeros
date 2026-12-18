class DeleteTrackUseCase {

    /**
     * @param {TrackRepository} trackRepository
     * @param {CleanTagUseCase} cleanTagUseCase
     * @param {?{execute: (candidates: (?string)[]) => Promise<void>}} removeUnusedMediaUseCase
     */
    constructor(trackRepository, cleanTagUseCase, removeUnusedMediaUseCase = null) {
        this.trackRepository = trackRepository;
        this.cleanTagUseCase = cleanTagUseCase;
        this.removeUnusedMediaUseCase = removeUnusedMediaUseCase;
    }

    /**
     * @param {string} id
     */
    async execute(id) {
        const track = this.removeUnusedMediaUseCase
            ? (await this.trackRepository.getAll()).find(t => t.id === id)
            : null;

        await this.trackRepository.delete(id);
        await this.cleanTagUseCase.execute()

        if (track?.src) {
            try {
                await this.removeUnusedMediaUseCase.execute([track.src]);
            } catch (error) {
                console.error('Track media cleanup failed', error);
            }
        }
    }
}

module.exports = DeleteTrackUseCase;
