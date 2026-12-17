const MUSIC_FIELDS = ['artiste', 'titre', 'annee'];
const REMOVED_FIELDS = ['datePremiereN1', 'semainesN1'];

const isBlank = value => value === undefined || value === null || value === '';

class ValidTrackUseCase {

    /**
     * @param {Audio} track
     * @return {Audio}
     */
    execute(track) {
        if (!track.name || typeof track.name !== 'string') {
            throw new Error('Invalid track name');
        }

        if (!Array.isArray(track.tags)) {
            throw new Error('Invalid track tags');
        }

        if (track.startOffsetMs === undefined || track.startOffsetMs === null || track.startOffsetMs === '') {
            track.startOffsetMs = 0;
        } else {
            const startOffsetMs = Number(track.startOffsetMs);
            if (!Number.isInteger(startOffsetMs) || startOffsetMs < 0) {
                throw new Error('Invalid track start offset');
            }
            track.startOffsetMs = startOffsetMs;
        }

        if (isBlank(track.kind)) {
            track.kind = 'musique';
        }
        if (track.kind !== 'musique' && track.kind !== 'bruitage') {
            throw new Error('Invalid track kind');
        }

        REMOVED_FIELDS.forEach(field => delete track[field]);

        if (track.kind === 'bruitage') {
            MUSIC_FIELDS.forEach(field => delete track[field]);
            return track;
        }

        this.validText(track, 'artiste');
        this.validText(track, 'titre');

        if (isBlank(track.annee)) {
            delete track.annee;
        } else {
            const annee = Number(track.annee);
            if (!Number.isInteger(annee) || annee < 1900 || annee > 2100) {
                throw new Error('Invalid track year');
            }
            track.annee = annee;
        }

        return track
    }

    validText(track, field) {
        if (isBlank(track[field])) {
            delete track[field];
            return;
        }
        const value = String(track[field]).trim();
        if (value === '') {
            delete track[field];
        } else {
            track[field] = value;
        }
    }
}

module.exports = ValidTrackUseCase
