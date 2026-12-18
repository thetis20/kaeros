const Step = require('./Step.js');

class DubbingVideoStep extends Step {

    /**
     * @param {string} id
     * @param {string} name
     * @param {string} src
     * @param {string} description
     * @param {string} time
     * @param {{startOffsetMs: int, endOffsetMs: ?int, fadeInMs: int, fadeOutMs: int}[]} segments
     * @param {?string} cutSrc
     * @param {?string} revealSrc
     * @param {int} revealScale
     * @param {date} createdAt
     * @param {date} updatedAt
     */
    constructor(id, name, src, description, time, segments = [], cutSrc = null, revealSrc = null, revealScale = 80, createdAt, updatedAt) {
        super(id, name, "dubbing-video", createdAt, updatedAt);
        this.description = description;
        this.time = time;
        this.src = src;
        this.segments = segments;
        this.cutSrc = cutSrc;
        this.revealSrc = revealSrc;
        this.revealScale = revealScale;
    }
}

module.exports = DubbingVideoStep