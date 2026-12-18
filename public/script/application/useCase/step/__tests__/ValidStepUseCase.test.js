const ValidStepUseCase = require('../ValidStepUseCase');

describe('ValidStepUseCase', () => {
    const validStepUseCase = new ValidStepUseCase();

    it('accepts a step with a non-empty name', () => {
        const step = {name: 'Step One'};
        expect(validStepUseCase.execute(step)).toBe(step);
    });

    it('rejects a missing or empty name', () => {
        expect(() => validStepUseCase.execute({name: ''})).toThrow('Invalid step name');
        expect(() => validStepUseCase.execute({})).toThrow('Invalid step name');
    });

    describe('dubbing-video segments and cut', () => {
        const base = {name: 'Step One', type: 'dubbing-video'};

        it('defaults segments to an empty list and cutSrc to null', () => {
            const result = validStepUseCase.execute({...base});

            expect(result.segments).toEqual([]);
            expect(result.cutSrc).toBeNull();
        });

        it('keeps valid segments and fills fades with 1000 when omitted', () => {
            const result = validStepUseCase.execute({...base, segments: [{startOffsetMs: 250, endOffsetMs: 5000}, {startOffsetMs: '10', endOffsetMs: '', fadeInMs: 0, fadeOutMs: '200'}]});

            expect(result.segments).toEqual([
                {startOffsetMs: 250, endOffsetMs: 5000, fadeInMs: 1000, fadeOutMs: 1000},
                {startOffsetMs: 10, endOffsetMs: null, fadeInMs: 0, fadeOutMs: 200},
            ]);
        });

        it('rejects segments that is not an array', () => {
            expect(() => validStepUseCase.execute({...base, segments: 'x'})).toThrow('Invalid dubbing segments');
        });

        it('rejects invalid segment values', () => {
            const run = (segment) => () => validStepUseCase.execute({...base, segments: [segment]});

            expect(run({startOffsetMs: -1})).toThrow('Invalid dubbing start offset');
            expect(run({startOffsetMs: 1.5})).toThrow('Invalid dubbing start offset');
            expect(run({endOffsetMs: -1})).toThrow('Invalid dubbing end offset');
            expect(run({startOffsetMs: 100, endOffsetMs: 100})).toThrow('Invalid dubbing offsets range');
            expect(run({startOffsetMs: 100, endOffsetMs: 50})).toThrow('Invalid dubbing offsets range');
            expect(run({fadeInMs: -1})).toThrow('Invalid dubbing fade in');
            expect(run({fadeOutMs: 1.5})).toThrow('Invalid dubbing fade out');
            expect(() => validStepUseCase.execute({...base, segments: [null]})).toThrow('Invalid dubbing segment');
        });

        it('normalizes an empty cutSrc to null, keeps a string and rejects other types', () => {
            expect(validStepUseCase.execute({...base, cutSrc: ''}).cutSrc).toBeNull();
            expect(validStepUseCase.execute({...base, cutSrc: '/tmp/cut.mp4'}).cutSrc).toBe('/tmp/cut.mp4');
            expect(() => validStepUseCase.execute({...base, cutSrc: 12})).toThrow('Invalid dubbing cut source');
        });

        it('does not touch segments on a step of another type', () => {
            const result = validStepUseCase.execute({name: 'Step One', type: 'image'});

            expect(result.segments).toBeUndefined();
            expect(result.cutSrc).toBeUndefined();
        });
    });

    describe('image scale', () => {
        it('defaults scale to 100 when omitted, null or empty', () => {
            expect(validStepUseCase.execute({name: 'Step One', type: 'image'}).scale).toBe(100);
            expect(validStepUseCase.execute({name: 'Step One', type: 'image', scale: null}).scale).toBe(100);
            expect(validStepUseCase.execute({name: 'Step One', type: 'image', scale: ''}).scale).toBe(100);
        });

        it('coerces a numeric string scale to a number', () => {
            expect(validStepUseCase.execute({name: 'Step One', type: 'image', scale: '40'}).scale).toBe(40);
        });

        it('rejects out-of-range or non-integer scale', () => {
            expect(() => validStepUseCase.execute({name: 'Step One', type: 'image', scale: -1})).toThrow('Invalid image scale');
            expect(() => validStepUseCase.execute({name: 'Step One', type: 'image', scale: 101})).toThrow('Invalid image scale');
            expect(() => validStepUseCase.execute({name: 'Step One', type: 'image', scale: 12.5})).toThrow('Invalid image scale');
        });
    });

    describe('dubbing-video reveal', () => {
        it('defaults revealScale to 80 when omitted, null or empty', () => {
            expect(validStepUseCase.execute({name: 'Step One', type: 'dubbing-video'}).revealScale).toBe(80);
            expect(validStepUseCase.execute({name: 'Step One', type: 'dubbing-video', revealScale: null}).revealScale).toBe(80);
            expect(validStepUseCase.execute({name: 'Step One', type: 'dubbing-video', revealScale: ''}).revealScale).toBe(80);
        });

        it('coerces a numeric string revealScale and accepts the bounds', () => {
            expect(validStepUseCase.execute({name: 'Step One', type: 'dubbing-video', revealScale: '40'}).revealScale).toBe(40);
            expect(validStepUseCase.execute({name: 'Step One', type: 'dubbing-video', revealScale: 0}).revealScale).toBe(0);
            expect(validStepUseCase.execute({name: 'Step One', type: 'dubbing-video', revealScale: 100}).revealScale).toBe(100);
        });

        it('rejects out-of-range or non-integer revealScale', () => {
            expect(() => validStepUseCase.execute({name: 'Step One', type: 'dubbing-video', revealScale: -1})).toThrow('Invalid dubbing reveal scale');
            expect(() => validStepUseCase.execute({name: 'Step One', type: 'dubbing-video', revealScale: 101})).toThrow('Invalid dubbing reveal scale');
            expect(() => validStepUseCase.execute({name: 'Step One', type: 'dubbing-video', revealScale: 12.5})).toThrow('Invalid dubbing reveal scale');
        });

        it('normalizes an empty or missing revealSrc to null and keeps a set one', () => {
            expect(validStepUseCase.execute({name: 'Step One', type: 'dubbing-video'}).revealSrc).toBeNull();
            expect(validStepUseCase.execute({name: 'Step One', type: 'dubbing-video', revealSrc: ''}).revealSrc).toBeNull();
            expect(validStepUseCase.execute({name: 'Step One', type: 'dubbing-video', revealSrc: '/tmp/r.png'}).revealSrc).toBe('/tmp/r.png');
        });

        it('does not touch reveal fields on a step of another type', () => {
            const result = validStepUseCase.execute({name: 'Step One', type: 'image'});
            expect(result.revealSrc).toBeUndefined();
            expect(result.revealScale).toBeUndefined();
        });
    });
});
