import '../../../lib/i18n';
import {render, screen, fireEvent} from '@testing-library/react';
import CueButton from '../CueButton';

const track = {id: 't1', name: 'Générique'};

describe('CueButton', () => {
    it('renders nothing without onToggle', () => {
        const {container} = render(<CueButton track={track} previewId={null}/>);
        expect(container).toBeEmptyDOMElement();
    });

    it('calls onToggle with the track on click', () => {
        const onToggle = jest.fn();
        render(<CueButton track={track} previewId={null} onToggle={onToggle}/>);
        fireEvent.click(screen.getByRole('button', {name: 'Pré-écouter'}));
        expect(onToggle).toHaveBeenCalledWith(track);
    });

    it('offers to stop and is pressed while this track is previewed', () => {
        render(<CueButton track={track} previewId="t1" onToggle={() => {}}/>);
        const button = screen.getByRole('button', {name: "Arrêter la pré-écoute"});
        expect(button).toHaveAttribute('aria-pressed', 'true');
        expect(button).toHaveAttribute('title', "Arrêter la pré-écoute");
    });

    it('is not pressed when another track is previewed', () => {
        render(<CueButton track={track} previewId="t2" onToggle={() => {}}/>);
        expect(screen.getByRole('button', {name: 'Pré-écouter'})).toHaveAttribute('aria-pressed', 'false');
    });
});
