export function usedTags(tracks, tags) {
    const used = new Set(tracks.flatMap((track) => track.tags ?? []));
    return tags.filter((tag) => used.has(tag.id));
}
