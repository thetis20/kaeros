const Audio = require("../../entity/Audio");

class ListTrackUseCase {

    /**
     * @param {TrackRepository} trackRepository
     * @param {TagRepository} tagRepository
     */
    constructor(trackRepository, tagRepository) {
        this.trackRepository = trackRepository;
        this.tagRepository = tagRepository;
    }

    /**
     * @returns {Promise<Audio[]>}
     */
    async execute() {
        const tracks = await this.trackRepository.getAll();
        const tags = await this.tagRepository.getAll();
        const bruitageTagIds = tags.filter(tag => tag.name === 'Bruitage').map(tag => tag.id);

        return tracks.map(t => {
            const kind = t.kind || ((t.tags || []).some(id => bruitageTagIds.includes(id)) ? 'bruitage' : 'musique');
            return new Audio(t.id, t.name, t.src, t.tags, t.startOffsetMs, t.createdAt, t.updatedAt, {
                kind,
                artiste: t.artiste,
                titre: t.titre,
                annee: t.annee,
                datePremiereN1: t.datePremiereN1,
                semainesN1: t.semainesN1,
            });
        });
    }
}

module.exports = ListTrackUseCase;
