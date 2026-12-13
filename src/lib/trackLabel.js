export function trackLabel(track, t) {
    if ((track.kind ?? 'musique') !== 'musique' || !track.artiste || !track.titre) {
        return track.name;
    }
    let label = `${track.artiste} — ${track.titre}`;
    if (track.annee) label += ` · ${track.annee}`;
    if (track.semainesN1) label += ` · ${t('musique.semainesN1Short', { count: track.semainesN1 })}`;
    return label;
}
