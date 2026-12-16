import {usedTags} from '../usedTags';

const tags = [
    {id: 'a', name: 'A'},
    {id: 'b', name: 'B'},
    {id: 'c', name: 'C'},
];

describe('usedTags', () => {
    it('keeps only the tags carried by at least one track, in the tags order', () => {
        const tracks = [{id: 't1', tags: ['c']}, {id: 't2', tags: ['a', 'c']}];

        expect(usedTags(tracks, tags).map((tag) => tag.id)).toEqual(['a', 'c']);
    });

    it('returns nothing when there are no tracks or no tags', () => {
        expect(usedTags([], tags)).toEqual([]);
        expect(usedTags([{id: 't1', tags: ['a']}], [])).toEqual([]);
    });

    it('tolerates a track without tags and ignores unknown tag ids', () => {
        const tracks = [{id: 't1'}, {id: 't2', tags: ['zzz']}];

        expect(usedTags(tracks, tags)).toEqual([]);
    });
});
