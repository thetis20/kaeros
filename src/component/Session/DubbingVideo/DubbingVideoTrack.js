import 'react';
import {STATUS_DESCRIPTION, STATUS_RUNNING, STATUS_REVEAL} from '../../../entity/DubbingVideoTrack'
import DescriptionDubbingVideo from "./DescriptionDubbingVideo";
import RunningDubbingVideo from "./RunningDubbingVideo";
import {ImageStage} from "../ImageTrack";
import {toFileUrl} from "../../../lib/mediaUrl";
import {imageBackgroundUrl} from "../backgrounds";

function DubbingVideoTrack({track, index, theme}) {

    switch (track.status) {
        case STATUS_DESCRIPTION:
            return <DescriptionDubbingVideo track={track} index={index} theme={theme}/>
        case STATUS_RUNNING:
            return <RunningDubbingVideo track={track}/>
        case STATUS_REVEAL:
            return <ImageStage url={toFileUrl(track.revealSrc)} scale={track.revealScale ?? 80} background={true} backgroundUrl={imageBackgroundUrl(theme)} alt={track.name}/>
        default:
            return null
    }
}

export default DubbingVideoTrack;