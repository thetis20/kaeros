export function normalize(value) {
    return String(value ?? '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/\b(featuring|feat|ft)\b\.?/g, ' & ')
        .replace(/ et /g, ' & ')
        .replace(/&/g, ' and ')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
}

export function findTrackForHit(tracks, { artiste, titre, trackId }) {
    if (trackId) {
        const linked = (tracks ?? []).find((track) => track.id === trackId);
        if (linked && (linked.kind ?? 'musique') === 'musique') return linked;
    }
    const wantedTitre = normalize(titre);
    if (!wantedTitre) return null;
    const wantedArtiste = normalize(artiste);
    const candidates = (tracks ?? []).filter((track) => (track.kind ?? 'musique') === 'musique' && track.artiste && track.titre);
    const sameTitre = candidates.filter((track) => normalize(track.titre) === wantedTitre);
    const exact = sameTitre.find((track) => normalize(track.artiste) === wantedArtiste);
    if (exact) return exact;
    return sameTitre.length === 1 ? sameTitre[0] : null;
}
