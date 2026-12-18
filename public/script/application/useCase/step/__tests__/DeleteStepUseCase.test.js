const DeleteStepUseCase = require('../DeleteStepUseCase');

describe('DeleteStepUseCase dubbing cut cleanup', () => {
    let repository;
    let storage;
    let scheduled;
    let sweep;
    let useCase;

    beforeEach(() => {
        repository = {
            delete: jest.fn().mockResolvedValue(undefined),
            getByWorkflowId: jest.fn().mockResolvedValue([]),
        };
        storage = {removeStale: jest.fn().mockResolvedValue(undefined)};
        scheduled = [];
        sweep = {execute: jest.fn().mockResolvedValue(undefined)};
        useCase = new DeleteStepUseCase(
            repository,
            storage,
            sweep,
            (fn) => { scheduled.push(fn); return scheduled.length; },
            () => {}
        );
    });

    async function runLastScheduled() {
        await scheduled[scheduled.length - 1]();
    }

    it('removes the cuts of a step that stays deleted', async () => {
        await useCase.execute('w1', 's1');

        expect(storage.removeStale).not.toHaveBeenCalled();
        await runLastScheduled();
        expect(storage.removeStale).toHaveBeenCalledWith('s1', null);
    });

    it('keeps the cuts of a step recreated by a workflow save', async () => {
        await useCase.execute('w1', 's1');
        await useCase.execute('w1', 's2');
        repository.getByWorkflowId.mockResolvedValue([{id: 's1'}]);

        await runLastScheduled();

        expect(storage.removeStale).toHaveBeenCalledTimes(1);
        expect(storage.removeStale).toHaveBeenCalledWith('s2', null);
    });

    it('sweeps the media folder of each touched workflow once', async () => {
        await useCase.execute('w1', 's1');
        await useCase.execute('w1', 's2');
        await useCase.execute('w2', 's3');

        await runLastScheduled();

        expect(sweep.execute.mock.calls).toEqual([['w1'], ['w2']]);
    });

    it('does not schedule anything without cleanup dependencies', async () => {
        await new DeleteStepUseCase(repository).execute('w1', 's1');

        expect(repository.delete).toHaveBeenCalledWith('w1', 's1');
        expect(scheduled).toHaveLength(0);
    });
});
