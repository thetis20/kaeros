const StepFactory = require('../StepFactory');
const ImageStep = require('../ImageStep');
const DubbingVideoStep = require('../DubbingVideoStep');
const VideoStep = require('../VideoStep');
const TimeStep = require('../TimeStep');
const BattleRoyalStep = require('../BattleRoyalStep');

describe('StepFactory', () => {
    const createdAt = new Date('2024-01-01T00:00:00.000Z');
    const updatedAt = new Date('2024-01-02T00:00:00.000Z');

    it('builds one segment from the legacy offset fields', () => {
        const data = {
            type: 'dubbing-video',
            id: 's1',
            name: 'Step One',
            src: '/tmp/video.mp4',
            description: 'A description',
            time: '2min',
            startOffsetMs: 250,
            endOffsetMs: 5000,
            fadeOutMs: 2000,
            fadeInMs: 1500,
            createdAt,
            updatedAt,
        };

        const step = StepFactory.fromData(data);

        expect(step).toBeInstanceOf(DubbingVideoStep);
        expect(step.segments).toEqual([{startOffsetMs: 250, endOffsetMs: 5000, fadeInMs: 1500, fadeOutMs: 2000}]);
        expect(step.cutSrc).toBeNull();
        expect(step.startOffsetMs).toBeUndefined();
    });

    describe('cut dubbing-video step', () => {
        const base = {type: 'dubbing-video', id: 's1', name: 'Step One', src: '/tmp/video.mp4', cutSrc: '/tmp/cut.mp4'};

        it('forgets the original: src becomes cutSrc and segments collapse to one full unfaded segment', () => {
            const step = StepFactory.fromData({
                ...base,
                segments: [
                    {startOffsetMs: 1000, endOffsetMs: 4000, fadeInMs: 500, fadeOutMs: 700},
                    {startOffsetMs: 10000, endOffsetMs: 12500, fadeInMs: 200, fadeOutMs: 300},
                ],
            });

            expect(step.src).toBe('/tmp/cut.mp4');
            expect(step.cutSrc).toBe('/tmp/cut.mp4');
            expect(step.segments).toEqual([{startOffsetMs: 0, endOffsetMs: 5500, fadeInMs: 0, fadeOutMs: 0}]);
        });

        it('migrates a step saved with the legacy offset fields', () => {
            const step = StepFactory.fromData({...base, startOffsetMs: 250, endOffsetMs: 5000});

            expect(step.src).toBe('/tmp/cut.mp4');
            expect(step.segments).toEqual([{startOffsetMs: 0, endOffsetMs: 4750, fadeInMs: 0, fadeOutMs: 0}]);
        });

        it('is idempotent on already migrated data', () => {
            const data = {...base, src: '/tmp/cut.mp4', segments: [{startOffsetMs: 0, endOffsetMs: 5500, fadeInMs: 0, fadeOutMs: 0}]};

            const step = StepFactory.fromData(data);

            expect(step.src).toBe('/tmp/cut.mp4');
            expect(step.segments).toEqual(data.segments);
            expect(StepFactory.fromData(JSON.parse(JSON.stringify(step))).segments).toEqual(data.segments);
        });

        it('sums only valid segments and ignores the ones with a missing or inverted end', () => {
            const step = StepFactory.fromData({
                ...base,
                segments: [
                    {startOffsetMs: 0, endOffsetMs: 2000, fadeInMs: 0, fadeOutMs: 0},
                    {startOffsetMs: 0, endOffsetMs: null, fadeInMs: 0, fadeOutMs: 0},
                    {startOffsetMs: 5000, endOffsetMs: 4000, fadeInMs: 0, fadeOutMs: 0},
                ],
            });

            expect(step.segments).toEqual([{startOffsetMs: 0, endOffsetMs: 2000, fadeInMs: 0, fadeOutMs: 0}]);
        });

        it('uses an open end (null = until the end of the cut file) when no segment is valid', () => {
            const step = StepFactory.fromData({...base, segments: [{startOffsetMs: 0, endOffsetMs: null, fadeInMs: 1000, fadeOutMs: 1000}]});

            expect(step.src).toBe('/tmp/cut.mp4');
            expect(step.segments).toEqual([{startOffsetMs: 0, endOffsetMs: null, fadeInMs: 0, fadeOutMs: 0}]);
        });
    });

    it('keeps segments untouched when there is no cutSrc', () => {
        const segments = [{startOffsetMs: 0, endOffsetMs: 1000, fadeInMs: 0, fadeOutMs: 0}];
        const step = StepFactory.fromData({type: 'dubbing-video', id: 's1', name: 'Step One', src: '/tmp/video.mp4', segments, startOffsetMs: 9});

        expect(step.src).toBe('/tmp/video.mp4');
        expect(step.segments).toBe(segments);
        expect(step.cutSrc).toBeNull();
    });

    it('creates no segment when there is no src and no segments', () => {
        const step = StepFactory.fromData({type: 'dubbing-video', id: 's1', name: 'Step One', src: ''});

        expect(step.segments).toEqual([]);
    });

    it('defaults the legacy segment when data was stored before the fields existed', () => {
        const data = {
            type: 'dubbing-video',
            id: 's1',
            name: 'Step One',
            src: '/tmp/video.mp4',
            description: 'A description',
            time: '2min',
            createdAt,
            updatedAt,
        };

        const step = StepFactory.fromData(data);

        expect(step.segments).toEqual([{startOffsetMs: 0, endOffsetMs: null, fadeInMs: 1000, fadeOutMs: 1000}]);
    });

    it('preserves revealSrc and revealScale of a dubbing-video step, defaulting to null and 80', () => {
        const base = {type: 'dubbing-video', id: 's1', name: 'Step One', src: '/tmp/video.mp4', description: 'd', time: '2min', createdAt, updatedAt};

        const step = StepFactory.fromData({...base, revealSrc: '/tmp/reveal.png', revealScale: 55});
        expect(step.revealSrc).toBe('/tmp/reveal.png');
        expect(step.revealScale).toBe(55);
        expect(step.createdAt).toBe(createdAt);
        expect(step.updatedAt).toBe(updatedAt);

        const legacy = StepFactory.fromData(base);
        expect(legacy.revealSrc).toBeNull();
        expect(legacy.revealScale).toBe(80);
    });

    it('reconstructs an image step', () => {
        const step = StepFactory.fromData({type: 'image', id: 's1', name: 'Step One', src: '/tmp/img.png', createdAt, updatedAt});
        expect(step).toBeInstanceOf(ImageStep);
        expect(step.src).toBe('/tmp/img.png');
    });

    it('preserves the scale of an image step', () => {
        const step = StepFactory.fromData({type: 'image', id: 's1', name: 'Step One', src: '/tmp/img.png', scale: 40, createdAt, updatedAt});
        expect(step.scale).toBe(40);
        expect(step.createdAt).toBe(createdAt);
        expect(step.updatedAt).toBe(updatedAt);
    });

    it('defaults the scale of an image step to 100', () => {
        const step = StepFactory.fromData({type: 'image', id: 's1', name: 'Step One', src: '/tmp/img.png', createdAt, updatedAt});
        expect(step.scale).toBe(100);
    });

    it('preserves the background flag of an image step, defaulting to true', () => {
        expect(StepFactory.fromData({type: 'image', id: 's1', name: 'Step One', src: '/tmp/img.png', background: false, createdAt, updatedAt}).background).toBe(false);
        const step = StepFactory.fromData({type: 'image', id: 's1', name: 'Step One', src: '/tmp/img.png', createdAt, updatedAt});
        expect(step.background).toBe(true);
        expect(step.createdAt).toBe(createdAt);
    });

    it('reconstructs a video step', () => {
        const step = StepFactory.fromData({type: 'video', id: 's1', name: 'Step One', src: '/tmp/video.mp4', loop: true, createdAt, updatedAt});
        expect(step).toBeInstanceOf(VideoStep);
        expect(step.loop).toBe(true);
    });

    it('reconstructs a time step', () => {
        const step = StepFactory.fromData({type: 'time', id: 's1', name: 'Step One', impro: 1, minutes: 5, createdAt, updatedAt});
        expect(step).toBeInstanceOf(TimeStep);
        expect(step.minutes).toBe(5);
    });

    it('reconstructs a battle-royal step', () => {
        const step = StepFactory.fromData({type: 'battle-royal', id: 's1', name: 'Step One', players: ['p1', 'p2'], createdAt, updatedAt});
        expect(step).toBeInstanceOf(BattleRoyalStep);
        expect(step.players).toEqual(['p1', 'p2']);
    });
});
