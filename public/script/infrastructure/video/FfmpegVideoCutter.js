const fs = require('fs');
const path = require('path');
const {spawn} = require('child_process');
const VideoCutter = require('../../application/port/VideoCutter.js');

const STDERR_LINES = 20;

function resolveFfmpegPath() {
    return require('ffmpeg-static').replace('app.asar' + path.sep, 'app.asar.unpacked' + path.sep);
}

const seconds = (ms) => String(ms / 1000);

function buildFfmpegArgs(src, segments, outPath) {
    const args = ['-y'];
    segments.forEach((segment) => {
        args.push('-ss', seconds(segment.startOffsetMs), '-t', seconds(segment.endOffsetMs - segment.startOffsetMs), '-i', src);
    });

    const chains = segments.map((segment, index) => {
        const duration = segment.endOffsetMs - segment.startOffsetMs;
        const filters = ['setpts=PTS-STARTPTS'];
        if (segment.fadeInMs > 0) {
            filters.push(`fade=t=in:st=0:d=${seconds(segment.fadeInMs)}`);
        }
        if (segment.fadeOutMs > 0) {
            filters.push(`fade=t=out:st=${seconds(duration - segment.fadeOutMs)}:d=${seconds(segment.fadeOutMs)}`);
        }
        return `[${index}:v]${filters.join(',')}[v${index}]`;
    });
    const inputs = segments.map((segment, index) => `[v${index}]`).join('');
    chains.push(`${inputs}concat=n=${segments.length}:v=1:a=0[out]`);

    args.push(
        '-filter_complex', chains.join(';'),
        '-map', '[out]',
        '-an',
        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p',
        '-movflags', '+faststart',
        outPath
    );
    return args;
}

class FfmpegVideoCutter extends VideoCutter {

    constructor(ffmpegPath = resolveFfmpegPath) {
        super();
        this.ffmpegPath = ffmpegPath;
    }

    async cut(src, segments, outPath) {
        await fs.promises.mkdir(path.dirname(outPath), {recursive: true});
        const binary = typeof this.ffmpegPath === 'function' ? this.ffmpegPath() : this.ffmpegPath;

        await new Promise((resolve, reject) => {
            const child = spawn(binary, buildFfmpegArgs(src, segments, outPath), {stdio: ['ignore', 'ignore', 'pipe']});
            let stderr = '';
            child.stderr.on('data', (chunk) => {
                stderr += chunk.toString();
            });
            child.on('error', reject);
            child.on('close', (code) => {
                if (code === 0) {
                    resolve();
                    return;
                }
                const tail = stderr.trim().split('\n').slice(-STDERR_LINES).join('\n');
                reject(new Error(`ffmpeg exited with code ${code}\n${tail}`));
            });
        });
    }
}

module.exports = FfmpegVideoCutter;
module.exports.buildFfmpegArgs = buildFfmpegArgs;
module.exports.resolveFfmpegPath = resolveFfmpegPath;
