const Track = require('./Track.js');

class DubbingVideoTrack extends Track {
    constructor(step) {
        super(step);
        this.src = step.src
        this.description = step.description
        this.time = step.time
        this.startOffsetMs = step.startOffsetMs
        this.endOffsetMs = step.endOffsetMs
        this.fadeOutMs = step.fadeOutMs
        this.fadeInMs = step.fadeInMs
        this.revealSrc = step.revealSrc
        this.revealScale = step.revealScale
        this.paused = true
    }
}

module.exports = DubbingVideoTrack