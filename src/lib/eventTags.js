const DEFAULT_COLORS = {
    'Sport': '#12B886',
    'Politique': '#4C6EFF',
    'Cinéma': '#AE3EC9',
    'Musique': '#E64980',
    'Culture': '#F59F00',
    'Économie': '#5C940D',
    'Sciences': '#1098AD',
    'Justice': '#7950F2',
    'Conflit': '#E03131',
    'Catastrophe': '#F76707',
    'Décès': '#868E96',
};
const OTHER_COLORS = ['#4C6EFF', '#F76707', '#AE3EC9', '#12B886', '#F59F00', '#E64980', '#1098AD', '#5C940D'];

export const DEFAULT_EVENT_TAGS = Object.keys(DEFAULT_COLORS);

export function eventTagColor(name) {
    if (Object.prototype.hasOwnProperty.call(DEFAULT_COLORS, name)) return DEFAULT_COLORS[name];
    let hash = 0;
    for (const char of name) hash = (hash * 31 + char.codePointAt(0)) >>> 0;
    return OTHER_COLORS[hash % OTHER_COLORS.length];
}

export function toTagOptions(names) {
    return names.map((name) => ({ id: name, name, color: eventTagColor(name) }));
}
