const {spawn} = require('child_process');
const VideoProbe = require('../../application/port/VideoProbe.js');
const {resolveFfmpegPath} = require('./FfmpegVideoCutter.js');

function parseProbe(stderr) {
    const durationMatch = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(stderr);
    const durationMs = durationMatch
        ? Math.round((Number(durationMatch[1]) * 3600 + Number(durationMatch[2]) * 60 + Number(durationMatch[3])) * 1000)
        : null;

    const videoLine = stderr.split('\n').find((line) => /Stream #.*Video:/.test(line)) || '';
    const fpsMatch = /([\d.]+)\s*fps/.exec(videoLine) || /([\d.]+)\s*tbr/.exec(videoLine);
    const fps = fpsMatch ? Number(fpsMatch[1]) : null;

    return {durationMs, fps};
}

function run(binary, args) {
    return new Promise((resolve, reject) => {
        const child = spawn(binary, args, {stdio: ['ignore', 'ignore', 'pipe']});
        let stderr = '';
        child.stderr.on('data', (chunk) => {
            stderr += chunk.toString();
        });
        child.on('error', reject);
        child.on('close', (code) => resolve({code, stderr}));
    });
}

class FfmpegVideoProbe extends VideoProbe {

    constructor(ffmpegPath = resolveFfmpegPath) {
        super();
        this.ffmpegPath = ffmpegPath;
    }

    async probe(src) {
        const binary = typeof this.ffmpegPath === 'function' ? this.ffmpegPath() : this.ffmpegPath;
        const {stderr} = await run(binary, ['-hide_banner', '-i', src]);
        return parseProbe(stderr);
    }
}

module.exports = FfmpegVideoProbe;
module.exports.parseProbe = parseProbe;
