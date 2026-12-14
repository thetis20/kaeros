import {render, screen} from '@testing-library/react';
import ImageTrack from '../ImageTrack';

describe('Session ImageTrack', () => {
    it('renders the default background behind the picture', () => {
        const {container} = render(<ImageTrack track={{name: 'Slide', src: '/tmp/slide.png'}}/>);
        const background = container.querySelector('img[alt=""]');
        expect(background.getAttribute('src')).toBe('image/image-background.png');
        expect(container.firstChild.style.backgroundColor).toBe('black');
        expect(screen.getByAltText('Slide')).toBeInTheDocument();
    });

    it('renders the theme background when provided', () => {
        const theme = {imageBackground: '/themes/noel image.png'};
        const {container} = render(<ImageTrack track={{name: 'Slide', src: '/tmp/slide.png'}} theme={theme}/>);
        const background = container.querySelector('img[alt=""]');
        expect(background.getAttribute('src')).toBe('file:///themes/noel%20image.png');
    });

    it('falls back to the default when the theme has no image background', () => {
        const theme = {imageBackground: null, dubbingBackground: '/themes/d.png'};
        const {container} = render(<ImageTrack track={{name: 'Slide', src: '/tmp/slide.png'}} theme={theme}/>);
        expect(container.querySelector('img[alt=""]').getAttribute('src')).toBe('image/image-background.png');
    });

    it('renders no background image when background is false', () => {
        const {container} = render(<ImageTrack track={{name: 'Slide', src: '/tmp/slide.png', background: false}}
                                               theme={{imageBackground: '/themes/noel.png'}}/>);
        expect(container.querySelector('img[alt=""]')).toBeNull();
        expect(container.firstChild.style.backgroundColor).toBe('black');
    });

    it('sizes the image at 100% by default', () => {
        render(<ImageTrack track={{name: 'Slide', src: '/tmp/slide.png'}}/>);
        const img = screen.getByAltText('Slide');
        expect(img.style.width).toBe('100%');
        expect(img.style.height).toBe('100%');
        expect(img.style.objectFit).toBe('contain');
    });

    it('sizes the image according to scale', () => {
        render(<ImageTrack track={{name: 'Slide', src: '/tmp/slide.png', scale: 60}}/>);
        const img = screen.getByAltText('Slide');
        expect(img.style.width).toBe('60%');
        expect(img.style.height).toBe('60%');
    });
});
