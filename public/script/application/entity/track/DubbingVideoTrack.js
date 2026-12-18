const Track = require('./Track.js');

class DubbingVideoTrack extends Track {
    constructor(step) {
        super(step);
        const segment = (step.segments && step.segments[0]) || {}
        const cut = Boolean(step.cutSrc)
        this.src = cut ? step.cutSrc : step.src
        this.description = step.description
        this.time = step.time
        this.startOffsetMs = cut ? 0 : segment.startOffsetMs ?? 0
        this.endOffsetMs = cut ? null : segment.endOffsetMs ?? null
        this.fadeOutMs = cut ? 0 : segment.fadeOutMs ?? 1000
        this.fadeInMs = cut ? 0 : segment.fadeInMs ?? 1000
        this.revealSrc = step.revealSrc
        this.revealScale = step.revealScale
        this.paused = true
    }
}

module.exports = DubbingVideoTrack