import React from 'react';
import { white } from '../../../enum/COLOR'
import Backdrop from '../Backdrop';
import { dubbingBackgroundUrl } from '../backgrounds';

function DescriptionDubbingVideo({ track, index, theme }) {

    return (
        <Backdrop src={dubbingBackgroundUrl(theme)} width='100%' height='100%'>
            <div style={{
                position: 'absolute',
                padding: 30,
                backgroundColor: '#0C0C0C92',
                color: white,
                borderRadius: '2em',
                whiteSpace: 'break-spaces',
                minWidth: 800,
                minHeight: 300,
                fontSize: '2.5em'
            }}>
                <div style={{ textAlign: 'right' }}>{track?.time}</div>
                <div>{track?.description}</div>
                <div style={{ position: 'absolute', right: 30, bottom: 30, fontSize: '0.5em' }}>{index}</div>
            </div>
        </Backdrop>
    );
}

export default DescriptionDubbingVideo;
