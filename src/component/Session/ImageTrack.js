import 'react';
import Backdrop from './Backdrop';
import {imageBackgroundUrl} from './backgrounds';
import {toFileUrl} from '../../lib/mediaUrl';

export function ImageStage({
    url,
    scale = 100,
    background = true,
    backgroundUrl = imageBackgroundUrl(null),
    alt,
    width = '100vw',
    height = '100vh'
}) {
    const picture = (
        <img
            style={{
                width: `${scale}%`,
                height: `${scale}%`,
                objectFit: 'contain'
            }}
            src={url}
            alt={alt}/>
    );

    if (background) {
        return <Backdrop src={backgroundUrl} width={width} height={height}>{picture}</Backdrop>;
    }

    return (
        <div style={{
            display: 'flex',
            height,
            width,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'black'
        }}>
            {picture}
        </div>
    );
}

function ImageTrack({track, theme}) {
    return <ImageStage
        url={toFileUrl(track.src)}
        scale={track.scale ?? 100}
        background={track.background !== false}
        backgroundUrl={imageBackgroundUrl(theme)}
        alt={track.name}/>;
}

export default ImageTrack;
