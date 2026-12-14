const ListWorkflowUseCase = require('../ListWorkflowUseCase');
const Workflow = require('../../../entity/Workflow');

describe('ListWorkflowUseCase', () => {
    it('keeps themeId when reconstructing workflows', async () => {
        const createdAt = new Date('2024-01-01T00:00:00.000Z');
        const updatedAt = new Date('2024-01-02T00:00:00.000Z');
        const repository = {getAll: async () => [
            {id: 'w1', name: 'A', color: '#fff', themeId: 't1', createdAt, updatedAt},
            {id: 'w2', name: 'B', color: '#000', createdAt, updatedAt},
        ]};

        const workflows = await new ListWorkflowUseCase(repository).execute();

        expect(workflows[0]).toBeInstanceOf(Workflow);
        expect(workflows[0]).toEqual(new Workflow('w1', 'A', '#fff', 't1', createdAt, updatedAt));
        expect(workflows[1].themeId).toBeNull();
    });
});
