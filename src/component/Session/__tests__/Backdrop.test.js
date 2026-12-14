import {render, screen} from '@testing-library/react';
import Backdrop from '../Backdrop';

describe('Backdrop', () => {
    it('renders the background image at full width on a black container', () => {
        const {container} = render(<Backdrop src="bg.png"/>);
        const img = container.querySelector('img');
        expect(img.getAttribute('src')).toBe('bg.png');
        expect(img.getAttribute('alt')).toBe('');
        expect(img).toHaveClass('width-full');
        expect(container.firstChild.style.backgroundColor).toBe('black');
        expect(container.firstChild.style.width).toBe('100vw');
        expect(container.firstChild.style.height).toBe('100vh');
    });

    it('applies custom dimensions', () => {
        const {container} = render(<Backdrop src="bg.png" width="100%" height="50%"/>);
        expect(container.firstChild.style.width).toBe('100%');
        expect(container.firstChild.style.height).toBe('50%');
    });

    it('layers children over the image', () => {
        render(<Backdrop src="bg.png"><span>content</span></Backdrop>);
        expect(screen.getByText('content').parentElement.style.position).toBe('absolute');
    });
});
