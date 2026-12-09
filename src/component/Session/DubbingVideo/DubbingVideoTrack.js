import 'react';
import {STATUS_DESCRIPTION, STATUS_RUNNING, STATUS_REVEAL} from '../../../entity/DubbingVideoTrack'
import DescriptionDubbingVideo from "./DescriptionDubbingVideo";
import RunningDubbingVideo from "./RunningDubbingVideo";
import {ImageStage} from "../ImageTrack";
import {toFileUrl} from "../../../lib/mediaUrl";

function DubbingVideoTrack({track, index}) {

    switch (track.status) {
        case STATUS_DESCRIPTION:
            return <DescriptionDubbingVideo track={track} index={index}/>
        case STATUS_RUNNING:
            return <RunningDubbingVideo track={track}/>
        case STATUS_REVEAL:
            return <ImageStage url={toFileUrl(track.revealSrc)} scale={track.revealScale ?? 80} background={true} alt={track.name}/>
        default:
            return null
    }
}

export default DubbingVideoTrack;