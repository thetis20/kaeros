class VideoProbe {

    /**
     * @param {string} src source video path
     * @returns {Promise<{fps: number|null, durationMs: number|null}>}
     */
    probe(src) {
        throw new Error("Not implemented");
    }
}

module.exports = VideoProbe;
