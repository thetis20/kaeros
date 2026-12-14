import {imageBackgroundUrl, dubbingBackgroundUrl} from '../backgrounds';

describe('session backgrounds', () => {
    it('returns the defaults without theme', () => {
        expect(imageBackgroundUrl(null)).toBe('image/image-background.png');
        expect(dubbingBackgroundUrl(null)).toBe('image/dubbing-background.png');
    });

    it('returns the defaults when the paths are empty', () => {
        const theme = {imageBackground: '', dubbingBackground: null};
        expect(imageBackgroundUrl(theme)).toBe('image/image-background.png');
        expect(dubbingBackgroundUrl(theme)).toBe('image/dubbing-background.png');
    });

    it('returns file urls for the theme paths', () => {
        const theme = {imageBackground: '/t/a b.png', dubbingBackground: '/t/d.png'};
        expect(imageBackgroundUrl(theme)).toBe('file:///t/a%20b.png');
        expect(dubbingBackgroundUrl(theme)).toBe('file:///t/d.png');
    });
});
