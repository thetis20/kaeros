/**
 * @param {{date: string, artiste: string, titre: string, trackId?: string|null}[]} entries sorted by date ascending
 * @returns {{date: string, fin: string, artiste: string, titre: string, semaines: number, trackId: string|null, dates: string[]}[]}
 */
function groupRuns(entries) {
    const runs = [];
    let current = null;
    for (const {date, artiste, titre, trackId = null} of entries) {
        if (current && current.artiste === artiste && current.titre === titre) {
            current.dates.push(date);
            current.fin = date;
            current.semaines += 1;
            current.trackId = current.trackId ?? trackId;
        } else {
            current = {date, fin: date, artiste, titre, semaines: 1, trackId, dates: [date]};
            runs.push(current);
        }
    }
    return runs;
}

module.exports = {groupRuns};
