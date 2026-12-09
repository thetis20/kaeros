import {render} from '@testing-library/react';
import DubbingVideoTrack from '../DubbingVideoTrack';
import Track from '../../../../entity/DubbingVideoTrack';

describe('DubbingVideoTrack component', () => {
    it('renders the reveal image in STATUS_REVEAL', () => {
        const track = new Track({name: 'Sketch', revealSrc: '/tmp/reveal.png', revealScale: 60, status: 'STATUS_REVEAL', paused: true});
        const {container} = render(<DubbingVideoTrack track={track} index={0}/>);

        const img = container.querySelector('img');
        expect(img).not.toBeNull();
        expect(img.getAttribute('src')).toContain('reveal.png');
    });
});
