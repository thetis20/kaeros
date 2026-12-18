const ImageStep = require('./ImageStep')
const DubbingVideoStep = require("./DubbingVideoStep");
const VideoStep = require("./VideoStep");
const TimeStep = require("./TimeStep");
const BattleRoyalStep = require("./BattleRoyalStep");

class StepFactory {

    static segmentsFromData(data) {
        if (data.segments !== undefined) {
            return data.segments;
        }
        if (!data.src) {
            return undefined;
        }
        return [{
            startOffsetMs: data.startOffsetMs || 0,
            endOffsetMs: data.endOffsetMs ?? null,
            fadeInMs: data.fadeInMs ?? 1000,
            fadeOutMs: data.fadeOutMs ?? 1000,
        }];
    }

    static cutSegments(segments) {
        const total = (segments || []).reduce((sum, segment) => {
            const duration = segment.endOffsetMs - (segment.startOffsetMs || 0);
            return Number.isFinite(duration) && duration > 0 ? sum + duration : sum;
        }, 0);
        return [{startOffsetMs: 0, endOffsetMs: total > 0 ? total : null, fadeInMs: 0, fadeOutMs: 0}];
    }

    static fromData(data) {
        switch (data.type) {
            case 'image':
                return new ImageStep(data.id, data.name, data.src, data.scale, data.background, data.createdAt, data.updatedAt)
            case 'dubbing-video': {
                const segments = StepFactory.segmentsFromData(data);
                if (data.cutSrc) {
                    return new DubbingVideoStep(data.id, data.name, data.cutSrc, data.description, data.time, StepFactory.cutSegments(segments), data.cutSrc, data.revealSrc, data.revealScale, data.createdAt, data.updatedAt)
                }
                return new DubbingVideoStep(data.id, data.name, data.src, data.description, data.time, segments, data.cutSrc, data.revealSrc, data.revealScale, data.createdAt, data.updatedAt)
            }
            case 'video':
                return new VideoStep(data.id, data.name, data.src, data.loop, data.createdAt, data.updatedAt)
            case 'time':
                return new TimeStep(data.id, data.name, data.impro, data.minutes, data.createdAt, data.updatedAt)
            case 'battle-royal':
                return new BattleRoyalStep(data.id, data.name, data.players, data.createdAt, data.updatedAt)
        }
    }

}

module.exports = StepFactory