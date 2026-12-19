import '../../../lib/i18n';
import {render, screen, fireEvent} from '@testing-library/react';
import VideoPreviewDialog from '../VideoPreviewDialog';
import {toFileUrl} from '../../../lib/mediaUrl';

describe('VideoPreviewDialog', () => {
    const value = {name: 'Extrait', src: '/tmp/mon extrait.mp4'};

    function renderDialog() {
        const onClose = jest.fn();
        render(<VideoPreviewDialog value={value} onClose={onClose}/>);
        return {onClose};
    }

    beforeEach(() => {
        jest.spyOn(window.HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve());
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('shows the name and plays the video from its file url', () => {
        renderDialog();
        expect(screen.getByRole('heading', {name: 'Extrait'})).toBeTruthy();
        expect(screen.getByTestId('video-preview').getAttribute('src')).toBe(toFileUrl(value.src));
    });

    it('the Fermer button calls onClose', () => {
        const {onClose} = renderDialog();
        fireEvent.click(screen.getByRole('button', {name: 'Fermer'}));
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('focuses the Fermer button and Escape calls onClose', () => {
        const {onClose} = renderDialog();
        const button = screen.getByRole('button', {name: 'Fermer'});
        expect(document.activeElement).toBe(button);
        fireEvent.keyDown(button, {key: 'Escape'});
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('clicking the overlay calls onClose', () => {
        const {onClose} = renderDialog();
        fireEvent.click(screen.getByRole('dialog').parentElement);
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('clicking inside the box does not call onClose', () => {
        const {onClose} = renderDialog();
        fireEvent.click(screen.getByRole('dialog'));
        expect(onClose).not.toHaveBeenCalled();
    });
});
