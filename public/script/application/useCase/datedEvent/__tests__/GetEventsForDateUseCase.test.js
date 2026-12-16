const GetEventsForDateUseCase = require('../GetEventsForDateUseCase.js');
const {makeRepository, event} = require('./helpers.js');

const olympics = event({
    id: 'jo', titre: 'JO 2024 à Paris', debut: '2024-07-26', heureDebut: '20:00', fin: '2024-08-11',
    afficherDu: '2024-06-26', afficherAu: '2024-08-31', score: 9,
});

describe('GetEventsForDateUseCase', () => {
    const run = (date, events = [olympics]) => new GetEventsForDateUseCase(makeRepository(events)).execute(date);

    it('hides the Olympics the day before the display window opens', () => {
        expect(run('2024-06-25')).toEqual({date: '2024-06-25', enCours: [], bientot: [], avant: []});
    });

    it('announces the Olympics 25 days ahead on July 1st', () => {
        const result = run('2024-07-01');
        expect(result.enCours).toEqual([]);
        expect(result.bientot).toEqual([{...olympics, jours: 25}]);
    });

    it('shows the Olympics as ongoing on the first and last day', () => {
        expect(run('2024-07-26').enCours).toEqual([{...olympics, jours: 0}]);
        expect(run('2024-08-11').enCours).toEqual([{...olympics, jours: 0}]);
        expect(run('2024-08-01').enCours).toHaveLength(1);
    });

    it('shows the Olympics as just before on August 20th, with the days since the end', () => {
        const result = run('2024-08-20');
        expect(result.avant).toEqual([{...olympics, jours: 9}]);
        expect(result.enCours).toEqual([]);
    });

    it('hides the Olympics on September 1st', () => {
        expect(run('2024-09-01')).toEqual({date: '2024-09-01', enCours: [], bientot: [], avant: []});
    });

    it('counts the days since a single-day event from its own date', () => {
        const single = event({id: 's', debut: '2000-05-01', afficherDu: '2000-05-01', afficherAu: '2000-05-04'});
        expect(run('2000-05-03', [single]).avant).toEqual([{...single, jours: 2}]);
        expect(run('2000-05-01', [single]).enCours).toEqual([{...single, jours: 0}]);
    });

    it('sorts enCours by score descending, bientot and avant by proximity then score', () => {
        const events = [
            event({id: 'a', titre: 'A', debut: '2000-01-10', afficherDu: '2000-01-01', afficherAu: '2000-01-10', score: 1}),
            event({id: 'b', titre: 'B', debut: '2000-01-10', afficherDu: '2000-01-01', afficherAu: '2000-01-10', score: 5}),
            event({id: 'c', titre: 'C', debut: '2000-01-05', afficherDu: '2000-01-01', afficherAu: '2000-01-05', score: 0}),
            event({id: 'd', titre: 'D', debut: '2000-01-08', afficherDu: '2000-01-01', afficherAu: '2000-01-12', score: 2}),
            event({id: 'e', titre: 'E', debut: '2000-01-08', afficherDu: '2000-01-01', afficherAu: '2000-01-12', score: 7}),
            event({id: 'f', titre: 'F', debut: '2000-01-09', afficherDu: '2000-01-01', afficherAu: '2000-01-12', score: 3}),
        ];
        expect(run('2000-01-09', events).enCours.map((e) => e.id)).toEqual(['f']);
        expect(run('2000-01-09', events).avant.map((e) => e.id)).toEqual(['e', 'd']);
        expect(run('2000-01-09', events).bientot.map((e) => e.id)).toEqual(['b', 'a']);
        expect(run('2000-01-04', events).bientot.map((e) => e.id)).toEqual(['c', 'e', 'd', 'f', 'b', 'a']);
    });

    it('rejects invalid dates', () => {
        expect(() => run('2024-02-31')).toThrow('Invalid date');
        expect(() => run('hier')).toThrow('Invalid date');
        expect(() => run(undefined)).toThrow('Invalid date');
    });
});
