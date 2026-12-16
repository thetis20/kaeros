import { DEFAULT_EVENT_TAGS, eventTagColor, toTagOptions } from '../eventTags';

describe('eventTags', () => {
    it('gives each default tag its own colour', () => {
        expect(new Set(DEFAULT_EVENT_TAGS.map(eventTagColor)).size).toBe(DEFAULT_EVENT_TAGS.length);
    });

    it('gives a custom tag a stable colour', () => {
        expect(eventTagColor('Jeux vidéo')).toMatch(/^#[0-9A-F]{6}$/);
        expect(eventTagColor('Jeux vidéo')).toBe(eventTagColor('Jeux vidéo'));
        expect(eventTagColor('constructor')).toMatch(/^#[0-9A-F]{6}$/);
    });

    it('uses the name as the option id', () => {
        expect(toTagOptions(['Sport'])).toEqual([{ id: 'Sport', name: 'Sport', color: '#12B886' }]);
    });
});
