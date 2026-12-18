const DeleteWorkflowUseCase = require('../DeleteWorkflowUseCase');

describe('DeleteWorkflowUseCase dubbing cut cleanup', () => {
    it('removes the cuts of every dubbing step of the deleted workflow', async () => {
        const workflowRepository = {delete: jest.fn().mockResolvedValue(undefined)};
        const stepRepository = {getByWorkflowId: jest.fn().mockResolvedValue([
            {id: 's1', type: 'dubbing-video'},
            {id: 's2', type: 'time'},
            {id: 's3', type: 'dubbing-video'},
        ])};
        const storage = {removeStale: jest.fn().mockResolvedValue(undefined)};

        await new DeleteWorkflowUseCase(workflowRepository, stepRepository, storage).execute('w1');

        expect(workflowRepository.delete).toHaveBeenCalledWith('w1');
        expect(storage.removeStale.mock.calls).toEqual([['s1', null], ['s3', null]]);
    });

    it('sweeps the workflow media folder after the deletion', async () => {
        const workflowRepository = {delete: jest.fn().mockResolvedValue(undefined)};
        const stepRepository = {getByWorkflowId: jest.fn().mockResolvedValue([])};
        const storage = {removeStale: jest.fn()};
        const sweep = {execute: jest.fn().mockResolvedValue(undefined)};

        await new DeleteWorkflowUseCase(workflowRepository, stepRepository, storage, sweep).execute('w1');

        expect(sweep.execute).toHaveBeenCalledWith('w1');
        expect(workflowRepository.delete.mock.invocationCallOrder[0]).toBeLessThan(sweep.execute.mock.invocationCallOrder[0]);
    });

    it('still deletes the workflow when the cleanup fails', async () => {
        const workflowRepository = {delete: jest.fn().mockResolvedValue(undefined)};
        const stepRepository = {getByWorkflowId: jest.fn().mockResolvedValue([{id: 's1', type: 'dubbing-video'}])};
        const storage = {removeStale: jest.fn().mockRejectedValue(new Error('EACCES'))};
        jest.spyOn(console, 'error').mockImplementation(() => {});

        await expect(new DeleteWorkflowUseCase(workflowRepository, stepRepository, storage).execute('w1')).resolves.toBeUndefined();
        expect(workflowRepository.delete).toHaveBeenCalledWith('w1');
    });
});
