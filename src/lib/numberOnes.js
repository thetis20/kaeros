import { normalize } from './trackMatch';

const isMusique = (track) => (track.kind ?? 'musique') === 'musique';
const keyOf = (artiste, titre) => `${normalize(artiste)}\u0000${normalize(titre)}`;

export function withNumberOnes(tracks, runs) {
    const list = tracks ?? [];
    const musiqueIds = new Set(list.filter(isMusique).map((track) => track.id));

    const firstByKey = new Map();
    list.forEach((track) => {
        if (!isMusique(track) || !track.artiste || !track.titre) return;
        const key = keyOf(track.artiste, track.titre);
        if (!firstByKey.has(key)) firstByKey.set(key, track.id);
    });

    const totals = new Map();
    (runs ?? []).forEach((run) => {
        const ownerId = run.trackId && musiqueIds.has(run.trackId)
            ? run.trackId
            : firstByKey.get(keyOf(run.artiste, run.titre));
        if (ownerId === undefined) return;
        const total = totals.get(ownerId) ?? { date: run.date, semaines: 0 };
        if (run.date < total.date) total.date = run.date;
        total.semaines += Number(run.semaines) || 0;
        totals.set(ownerId, total);
    });

    return list.map((track) => {
        const { datePremiereN1, semainesN1, ...rest } = track;
        const total = isMusique(track) ? totals.get(track.id) : undefined;
        return total ? { ...rest, datePremiereN1: total.date, semainesN1: total.semaines } : rest;
    });
}
