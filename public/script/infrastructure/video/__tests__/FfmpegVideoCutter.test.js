const {buildFfmpegArgs} = require('../FfmpegVideoCutter');

describe('buildFfmpegArgs', () => {
    const tail = ['-map', '[out]', '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '/out/cut.mp4'];

    it('builds a single segment with both fades', () => {
        const args = buildFfmpegArgs('/in.mp4', [{startOffsetMs: 2000, endOffsetMs: 5000, fadeInMs: 500, fadeOutMs: 500}], '/out/cut.mp4');

        expect(args).toEqual([
            '-y', '-ss', '2', '-t', '3', '-i', '/in.mp4',
            '-filter_complex', '[0:v]setpts=PTS-STARTPTS,fade=t=in:st=0:d=0.5,fade=t=out:st=2.5:d=0.5[v0];[v0]concat=n=1:v=1:a=0[out]',
            ...tail,
        ]);
    });

    it('omits fade filters when fades are 0', () => {
        const args = buildFfmpegArgs('/in.mp4', [{startOffsetMs: 0, endOffsetMs: 1500, fadeInMs: 0, fadeOutMs: 0}], '/out/cut.mp4');

        expect(args[args.indexOf('-filter_complex') + 1]).toBe('[0:v]setpts=PTS-STARTPTS[v0];[v0]concat=n=1:v=1:a=0[out]');
    });

    it('builds three segments in order with mixed fades', () => {
        const args = buildFfmpegArgs('/in.mp4', [
            {startOffsetMs: 1000, endOffsetMs: 3000, fadeInMs: 0, fadeOutMs: 250},
            {startOffsetMs: 10000, endOffsetMs: 14000, fadeInMs: 1000, fadeOutMs: 0},
            {startOffsetMs: 20500, endOffsetMs: 21000, fadeInMs: 0, fadeOutMs: 0},
        ], '/out/cut.mp4');

        expect(args.slice(0, 20)).toEqual([
            '-y',
            '-ss', '1', '-t', '2', '-i', '/in.mp4',
            '-ss', '10', '-t', '4', '-i', '/in.mp4',
            '-ss', '20.5', '-t', '0.5', '-i', '/in.mp4',
            '-filter_complex',
        ]);
        expect(args[20]).toBe([
            '[0:v]setpts=PTS-STARTPTS,fade=t=out:st=1.75:d=0.25[v0]',
            '[1:v]setpts=PTS-STARTPTS,fade=t=in:st=0:d=1[v1]',
            '[2:v]setpts=PTS-STARTPTS[v2]',
            '[v0][v1][v2]concat=n=3:v=1:a=0[out]',
        ].join(';'));
        expect(args.slice(21)).toEqual(tail);
    });
});
