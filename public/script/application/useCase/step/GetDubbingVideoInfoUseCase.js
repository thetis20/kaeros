class GetDubbingVideoInfoUseCase {

    /**
     * @param {import('../../port/VideoProbe')} videoProbe
     */
    constructor(videoProbe) {
        this.videoProbe = videoProbe;
    }

    /**
     * @param {{src: string}} payload
     * @returns {Promise<{fps: number|null}>}
     */
    async execute({src} = {}) {
        if (typeof src !== 'string' || src === '') {
            throw new Error('Invalid dubbing source');
        }

        const {fps} = await this.videoProbe.probe(src);
        return {fps};
    }
}

module.exports = GetDubbingVideoInfoUseCase;
