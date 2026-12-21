const {parseProbe} = require('../FfmpegVideoProbe');

describe('parseProbe', () => {
    const header = (video) => `Input #0, mov,mp4,m4a,3gp,3g2,mj2, from '/in.mp4':
  Duration: 00:01:23.45, start: 0.000000, bitrate: 2500 kb/s
  Stream #0:0[0x1](und): ${video}
  Stream #0:1[0x2](und): Audio: aac (LC), 48000 Hz, stereo, fltp, 128 kb/s
At least one output file must be specified`;

    it('reads the duration and an integer fps', () => {
        const stderr = header('Video: h264 (High), yuv420p, 1920x1080 [SAR 1:1 DAR 16:9], 2400 kb/s, 25 fps, 25 tbr, 12800 tbn');

        expect(parseProbe(stderr)).toEqual({durationMs: 83450, fps: 25});
    });

    it('reads a fractional fps', () => {
        const stderr = header('Video: h264 (High), yuv420p, 1280x720, 2400 kb/s, 29.97 fps, 29.97 tbr, 30k tbn');

        expect(parseProbe(stderr)).toEqual({durationMs: 83450, fps: 29.97});
    });

    it('falls back to tbr when fps is absent', () => {
        const stderr = header('Video: vp9, yuv420p, 1280x720, 24 tbr, 1k tbn');

        expect(parseProbe(stderr).fps).toBe(24);
    });

    it('returns null fps when the video stream has none', () => {
        const stderr = header('Video: mjpeg, yuvj420p, 640x480');

        expect(parseProbe(stderr)).toEqual({durationMs: 83450, fps: null});
    });

    it('returns null duration and fps when nothing matches', () => {
        expect(parseProbe('/in.mp4: Invalid data found when processing input')).toEqual({durationMs: null, fps: null});
    });

    it('ignores the fps of non-video streams', () => {
        const stderr = `  Duration: 01:00:00.00, start: 0.0
  Stream #0:0: Audio: aac, 48000 Hz, 50 fps`;

        expect(parseProbe(stderr)).toEqual({durationMs: 3600000, fps: null});
    });
});
