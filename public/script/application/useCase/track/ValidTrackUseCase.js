const MUSIC_FIELDS = ['artiste', 'titre', 'annee', 'datePremiereN1', 'semainesN1'];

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

        if (!Array.isArray(track.tags) || track.tags.length === 0) {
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

        if (isBlank(track.semainesN1)) {
            delete track.semainesN1;
        } else {
            const semainesN1 = Number(track.semainesN1);
            if (!Number.isInteger(semainesN1) || semainesN1 < 1) {
                throw new Error('Invalid track weeks');
            }
            track.semainesN1 = semainesN1;
        }

        if (isBlank(track.datePremiereN1)) {
            delete track.datePremiereN1;
        } else if (typeof track.datePremiereN1 !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(track.datePremiereN1)) {
            throw new Error('Invalid track date');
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
