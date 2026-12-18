class VideoCutter {

    /**
     * @param {string} src source video path
     * @param {{startOffsetMs: number, endOffsetMs: number, fadeInMs: number, fadeOutMs: number}[]} segments in playback order
     * @param {string} outPath destination file, its directory is created when missing
     * @returns {Promise<void>} rejects with the end of the encoder output when the cut fails
     */
    cut(src, segments, outPath) {
        throw new Error("Not implemented");
    }
}

module.exports = VideoCutter;
