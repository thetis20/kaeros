const PAGE_SIZE = 50;

function normalizeText(value) {
    return String(value ?? '')
        .toLowerCase()
        .replace(/œ/g, 'oe')
        .replace(/æ/g, 'ae')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[’‘`]/g, "'");
}

function queryWords(query) {
    return normalizeText(query).split(/\s+/).filter(Boolean);
}

function matchesWords(haystack, words) {
    return words.every((word) => haystack.includes(word));
}

function paginate(list, page) {
    const total = list.length;
    const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const requested = Number.isFinite(Number(page)) ? Math.floor(Number(page)) : 1;
    const current = Math.min(Math.max(1, requested), lastPage);
    return {
        items: list.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE),
        total,
        page: current,
        pageSize: PAGE_SIZE,
    };
}

function parseYear(year) {
    if (year === null || year === undefined || year === '') {
        return null;
    }
    const value = Number(year);
    if (!Number.isInteger(value)) {
        throw new Error(`Invalid year: ${year}`);
    }
    return value;
}

module.exports = {PAGE_SIZE, normalizeText, queryWords, matchesWords, paginate, parseYear};
