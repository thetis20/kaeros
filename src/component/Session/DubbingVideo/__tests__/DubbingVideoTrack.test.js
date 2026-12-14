import {render, screen} from '@testing-library/react';
import DubbingVideoTrack from '../DubbingVideoTrack';
import Track from '../../../../entity/DubbingVideoTrack';

describe('DubbingVideoTrack component', () => {
    const reveal = () => new Track({name: 'Sketch', revealSrc: '/tmp/reveal.png', revealScale: 60, status: 'STATUS_REVEAL', paused: true});

    it('renders the reveal image in STATUS_REVEAL', () => {
        render(<DubbingVideoTrack track={reveal()} index={0}/>);
        expect(screen.getByAltText('Sketch').getAttribute('src')).toContain('reveal.png');
    });

    it('uses the default image background behind the reveal', () => {
        const {container} = render(<DubbingVideoTrack track={reveal()} index={0}/>);
        expect(container.querySelector('img[alt=""]').getAttribute('src')).toBe('image/image-background.png');
    });

    it('uses the theme image background behind the reveal', () => {
        const {container} = render(<DubbingVideoTrack track={reveal()} index={0} theme={{imageBackground: '/t/noel.png'}}/>);
        expect(container.querySelector('img[alt=""]').getAttribute('src')).toBe('file:///t/noel.png');
    });
});
