jest.mock('../../../entity/track/TrackFactory', () => ({fromStep: jest.fn(() => null)}));

const CreateSessionUseCase = require('../CreateSessionUseCase');

describe('CreateSessionUseCase', () => {
    const steps = [{id: 's1'}];
    const stepRepository = {getByWorkflowId: jest.fn(async () => steps)};

    it('attaches the workflow theme to the session', async () => {
        const getTheme = {execute: jest.fn(async () => ({
            id: 't1', name: 'Noel', imageBackground: '/a.png', dubbingBackground: '/b.png', createdAt: new Date(), updatedAt: new Date(),
        }))};

        const session = await new CreateSessionUseCase(stepRepository, getTheme).execute({id: 'w1', themeId: 't1'});

        expect(getTheme.execute).toHaveBeenCalledWith('t1');
        expect(session.theme).toEqual({id: 't1', name: 'Noel', imageBackground: '/a.png', dubbingBackground: '/b.png'});
    });

    it('sets theme to null when the workflow has no theme or an unknown one', async () => {
        const getTheme = {execute: jest.fn(async () => null)};
        const useCase = new CreateSessionUseCase(stepRepository, getTheme);

        expect((await useCase.execute({id: 'w1'})).theme).toBeNull();
        expect((await useCase.execute({id: 'w1', themeId: 'gone'})).theme).toBeNull();
    });
});
