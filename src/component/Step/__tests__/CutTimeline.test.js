import {render, screen, fireEvent} from '@testing-library/react';
import CutTimeline from '../CutTimeline';

beforeAll(() => {
    if (typeof window.PointerEvent === 'undefined' || new window.PointerEvent('pointerdown', {clientX: 5}).clientX !== 5) {
        window.PointerEvent = class PointerEvent extends window.MouseEvent {
            constructor(type, init = {}) {
                super(type, init);
                this.pointerId = init.pointerId ?? 1;
            }
        };
    }
});

const labels = {play: 'Lire', stop: 'Arrêter', zoomIn: 'Zoom avant', zoomOut: 'Zoom arrière', zoomFit: 'Tout voir', volume: 'Volume', mute: 'Couper le son', unmute: 'Rétablir le son', segment: (n) => `Séquence ${n}`};
const seg = (start, end) => ({startOffsetMs: start, endOffsetMs: end, fadeInMs: 0, fadeOutMs: 0});

function setup(props = {}) {
    const handlers = {onSeek: jest.fn(), onSelect: jest.fn(), onSegmentChange: jest.fn(), onDragStart: jest.fn(), onZoomChange: jest.fn(), onVolumeChange: jest.fn(), onToggleMute: jest.fn()};
    render(
        <CutTimeline
            durationMs={10000}
            positionMs={0}
            segments={[seg(2000, 5000), seg(7000, 9000)]}
            selected={1}
            zoom={2}
            labels={labels}
            {...handlers}
            {...props}
        />
    );
    return handlers;
}

describe('CutTimeline', () => {
    it('renders numbered blocks and marks the selected one', () => {
        setup();
        expect(screen.getByLabelText('Séquence 1').textContent).toBe('1');
        expect(screen.getByLabelText('Séquence 2').textContent).toBe('2');
        expect(screen.getByLabelText('Séquence 2').className).toContain('is-selected');
        expect(screen.getByLabelText('Séquence 1').className).not.toContain('is-selected');
    });

    it('skips segments without a positive length', () => {
        setup({segments: [seg(2000, 2000), seg(3000, '')]});
        expect(screen.queryByLabelText('Séquence 1')).toBeNull();
        expect(screen.queryByLabelText('Séquence 2')).toBeNull();
    });

    it('selects a block on a click without movement', () => {
        const {onSelect, onSegmentChange, onSeek} = setup();
        const block = screen.getByLabelText('Séquence 1');
        fireEvent.pointerDown(block, {clientX: 300});
        fireEvent.pointerUp(block, {clientX: 300});
        expect(onSelect).toHaveBeenCalledWith(0);
        expect(onSegmentChange).not.toHaveBeenCalled();
        expect(onSeek).not.toHaveBeenCalled();
    });

    it('drags the start handle', () => {
        const {onSegmentChange, onSelect, onDragStart} = setup({zoom: 1, positionMs: 0});
        const handle = screen.getByLabelText('Séquence 1').querySelector('.is-start');
        fireEvent.pointerDown(handle, {clientX: 200});
        fireEvent.pointerMove(handle, {clientX: 250});
        fireEvent.pointerUp(handle, {clientX: 250});
        expect(onDragStart).toHaveBeenCalledTimes(1);
        expect(onSegmentChange).toHaveBeenLastCalledWith(0, {startOffsetMs: 2500, endOffsetMs: 5000});
        expect(onSelect).not.toHaveBeenCalled();
    });

    it('moves a block keeping its length', () => {
        const {onSegmentChange} = setup({zoom: 1});
        const block = screen.getByLabelText('Séquence 1');
        fireEvent.pointerDown(block, {clientX: 300});
        fireEvent.pointerMove(block, {clientX: 330});
        expect(onSegmentChange).toHaveBeenLastCalledWith(0, {startOffsetMs: 2300, endOffsetMs: 5300});
    });

    it('snaps a dragged edge to the playhead', () => {
        const {onSegmentChange} = setup({zoom: 1, positionMs: 2540});
        const handle = screen.getByLabelText('Séquence 1').querySelector('.is-start');
        fireEvent.pointerDown(handle, {clientX: 200});
        fireEvent.pointerMove(handle, {clientX: 250});
        expect(onSegmentChange).toHaveBeenLastCalledWith(0, {startOffsetMs: 2540, endOffsetMs: 5000});
    });

    it('seeks when pressing the track and while dragging', () => {
        const {onSeek} = setup({zoom: 1});
        const track = screen.getByTestId('cut-timeline-track');
        fireEvent.pointerDown(track, {clientX: 100});
        expect(onSeek).toHaveBeenLastCalledWith(1000);
        fireEvent.pointerMove(track, {clientX: 150});
        expect(onSeek).toHaveBeenLastCalledWith(1500);
        fireEvent.pointerUp(track, {clientX: 150});
        fireEvent.pointerMove(track, {clientX: 400});
        expect(onSeek).toHaveBeenCalledTimes(2);
    });

    it('asks the parent to zoom with the buttons', () => {
        const {onZoomChange} = setup({zoom: 2, durationMs: 100000});
        fireEvent.click(screen.getByLabelText('Zoom avant'));
        expect(onZoomChange).toHaveBeenLastCalledWith(3);
        fireEvent.click(screen.getByLabelText('Zoom arrière'));
        expect(onZoomChange).toHaveBeenLastCalledWith(2 / 1.5);
        fireEvent.click(screen.getByLabelText('Tout voir'));
        expect(onZoomChange).toHaveBeenLastCalledWith(1);
    });

    it('exposes zoomIn and zoomOut through its ref, clamped like the buttons', () => {
        const ref = {current: null};
        const {onZoomChange} = setup({ref, zoom: 2, durationMs: 100000});
        ref.current.zoomIn();
        expect(onZoomChange).toHaveBeenLastCalledWith(3);
        ref.current.zoomOut();
        expect(onZoomChange).toHaveBeenLastCalledWith(2 / 1.5);
    });

    it('clamps ref zoom to 1 when fully zoomed out', () => {
        const ref = {current: null};
        const {onZoomChange} = setup({ref, zoom: 1, durationMs: 100000});
        ref.current.zoomOut();
        expect(onZoomChange).toHaveBeenLastCalledWith(1);
    });

    it('zooms with ctrl + wheel', () => {
        const {onZoomChange} = setup({zoom: 2, durationMs: 100000});
        const viewport = document.querySelector('.cut-timeline-viewport');
        fireEvent.wheel(viewport, {ctrlKey: true, deltaY: -50, clientX: 100});
        expect(onZoomChange).toHaveBeenCalledTimes(1);
        expect(onZoomChange.mock.calls[0][0]).toBeGreaterThan(2);
    });

    it('shows the timecode and frame index', () => {
        setup({positionMs: 1000});
        expect(screen.getByText('00:00:01.000')).toBeTruthy();
        expect(screen.getByText('#25')).toBeTruthy();
    });

    it('shows the position over the total duration', () => {
        setup({positionMs: 2000});
        expect(screen.getByText('00:00:02.000')).toBeTruthy();
        expect(screen.getByText('/ 00:00:10.000')).toBeTruthy();
    });

    it('toggles playback from the play button and switches its label', () => {
        const onTogglePlay = jest.fn();
        const {rerender} = render(
            <CutTimeline durationMs={10000} segments={[]} labels={labels} onTogglePlay={onTogglePlay}/>
        );
        fireEvent.click(screen.getByLabelText('Lire'));
        expect(onTogglePlay).toHaveBeenCalledTimes(1);
        expect(screen.queryByLabelText('Arrêter')).toBeNull();
        rerender(<CutTimeline durationMs={10000} segments={[]} labels={labels} onTogglePlay={onTogglePlay} playing/>);
        expect(screen.getByLabelText('Arrêter')).toBeTruthy();
        expect(screen.queryByLabelText('Lire')).toBeNull();
    });

    it('ignores interactions when disabled', () => {
        const {onSelect, onSeek, onSegmentChange, onZoomChange} = setup({disabled: true, zoom: 1});
        const block = screen.getByLabelText('Séquence 1');
        fireEvent.pointerDown(block, {clientX: 300});
        fireEvent.pointerMove(block, {clientX: 400});
        fireEvent.pointerUp(block, {clientX: 400});
        fireEvent.pointerDown(screen.getByTestId('cut-timeline-track'), {clientX: 100});
        fireEvent.click(screen.getByLabelText('Zoom avant'));
        expect(onSelect).not.toHaveBeenCalled();
        expect(onSeek).not.toHaveBeenCalled();
        expect(onSegmentChange).not.toHaveBeenCalled();
        expect(onZoomChange).not.toHaveBeenCalled();
    });

    it('renders the mute button and the volume slider', () => {
        setup({volume: 0.8});
        expect(screen.getByLabelText('Couper le son').getAttribute('aria-pressed')).toBe('false');
        expect(screen.getByLabelText('Volume').value).toBe('80');
    });

    it('toggles mute from the button', () => {
        const {onToggleMute} = setup();
        fireEvent.click(screen.getByLabelText('Couper le son'));
        expect(onToggleMute).toHaveBeenCalledTimes(1);
    });

    it('reports the volume as a 0..1 ratio', () => {
        const {onVolumeChange} = setup();
        fireEvent.change(screen.getByLabelText('Volume'), {target: {value: '50'}});
        expect(onVolumeChange).toHaveBeenCalledWith(0.5);
    });

    it('shows a muted state with an empty slider', () => {
        setup({muted: true, volume: 0.8});
        expect(screen.getByLabelText('Rétablir le son').getAttribute('aria-pressed')).toBe('true');
        expect(screen.getByLabelText('Volume').value).toBe('0');
    });

    it('disables the volume controls', () => {
        setup({disabled: true});
        expect(screen.getByLabelText('Couper le son').disabled).toBe(true);
        expect(screen.getByLabelText('Volume').disabled).toBe(true);
    });
});
