const {v4: uuidv4} = require('uuid');
const Audio = require("../../entity/Audio");
const ValidTrackUseCase = require("./ValidTrackUseCase");

class CreateTrackUseCase {

    /**
     * @param {TrackRepository} trackRepository
     * @param {?import('../../port/ManagedMediaFiles')} mediaFiles
     */
    constructor(trackRepository, mediaFiles = null) {
        this.validTrackUseCase = new ValidTrackUseCase();
        this.trackRepository = trackRepository;
        this.mediaFiles = mediaFiles;
    }

    /**
     * @param {{name: string, src: string, tags: string[]}} track
     * @returns {Promise<Audio>}
     */
    async execute(track) {
        this.validTrackUseCase.execute(track);

        const id = uuidv4();
        const src = this.mediaFiles ? await this.mediaFiles.adopt(track.src, 'tracks', id) : track.src;
        const newTrack = new Audio(id, track.name, src, track.tags, track.startOffsetMs, undefined, undefined, {
            kind: track.kind,
            artiste: track.artiste,
            titre: track.titre,
            annee: track.annee,
        });
        await this.trackRepository.create(newTrack);

        return newTrack;
    }
}

module.exports = CreateTrackUseCase;
