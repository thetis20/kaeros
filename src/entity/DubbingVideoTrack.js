import Track from "./Track"

export const STATUS_DESCRIPTION = "STATUS_DESCRIPTION"
export const STATUS_RUNNING = "STATUS_RUNNING"
export const STATUS_REVEAL = "STATUS_REVEAL"

export default class DubbingVideoTrack extends Track {
    constructor(track) {
        super(track)
        this.src = track.src
        this.time = track.time
        this.description = track.description
        this.startOffsetMs = track.startOffsetMs || 0
        this.endOffsetMs = track.endOffsetMs === undefined ? null : track.endOffsetMs
        this.fadeOutMs = track.fadeOutMs === undefined ? 1000 : track.fadeOutMs
        this.fadeInMs = track.fadeInMs === undefined ? 1000 : track.fadeInMs
        this.paused = track.paused || false
        this.status = track.status || STATUS_DESCRIPTION
        this.currentTime = track.currentTime || 0
        this.duration = track.duration || 0
        this.revealSrc = track.revealSrc || null
        this.revealScale = track.revealScale === undefined || track.revealScale === null ? 80 : track.revealScale
    }

    canPlay() {
        return this.status !== STATUS_REVEAL && this.paused
    }

    canPause() {
        return this.status !== STATUS_REVEAL && !this.paused
    }

    canReveal() {
        return !!this.revealSrc && this.status === STATUS_RUNNING
    }

    reveal() {
        window.electronAPI.trackChange({status: STATUS_REVEAL, paused: true})
    }

    play() {
        if (this.status === STATUS_REVEAL) {
            return
        }
        const changes = {paused: false}
        if (this.status === STATUS_DESCRIPTION) {
            changes.status = STATUS_RUNNING
        }
        window.electronAPI.trackChange(changes)
    }

    run() {
        window.electronAPI.trackChange({
            status: STATUS_RUNNING,
            paused: false
        })
    }

    pause() {
        window.electronAPI.trackChange({
            paused: true
        })
    }
}