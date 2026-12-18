const ValidTrackUseCase = require("./ValidTrackUseCase");

class UpdateTrackUseCase {

    /**
     * @param {TrackRepository} trackRepository
     * @param {?import('../../port/ManagedMediaFiles')} mediaFiles
     * @param {?{execute: (candidates: (?string)[]) => Promise<void>}} removeUnusedMediaUseCase
     */
    constructor(trackRepository, mediaFiles = null, removeUnusedMediaUseCase = null) {
        this.validTrackUseCase = new ValidTrackUseCase();
        this.trackRepository = trackRepository;
        this.mediaFiles = mediaFiles;
        this.removeUnusedMediaUseCase = removeUnusedMediaUseCase;
    }

    /**
     * @param {string} id
     * @param {Audio} track
     * @returns {Promise<Audio>}
     */
    async execute(id, track) {
        this.validTrackUseCase.execute(track);

        const existing = this.removeUnusedMediaUseCase
            ? (await this.trackRepository.getAll()).find(t => t.id === id)
            : null;
        if (this.mediaFiles) {
            track.src = await this.mediaFiles.adopt(track.src, 'tracks', id);
        }

        track.updatedAt = new Date();
        await this.trackRepository.update(id, track);

        if (existing?.src && existing.src !== track.src) {
            try {
                await this.removeUnusedMediaUseCase.execute([existing.src]);
            } catch (error) {
                console.error('Track media cleanup failed', error);
            }
        }

        return track;
    }
}

module.exports = UpdateTrackUseCase;
