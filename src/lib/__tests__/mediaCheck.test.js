import {checkWorkflowMedia, hasIssues, issueName, messageKeyFor} from '../mediaCheck';
import {probeAll} from '../mediaProbe';

jest.mock('../mediaProbe', () => ({
    probeAll: jest.fn(),
}));

describe('mediaCheck', () => {
    beforeEach(() => {
        window.electronAPI = {
            mediaCheckWorkflow: jest.fn(),
        };
        probeAll.mockReset();
        probeAll.mockImplementation(async (items) => items.map((item) => ({...item, code: 'ok'})));
    });

    describe('messageKeyFor', () => {
        it('builds the i18n key from the error code', () => {
            expect(messageKeyFor('missing')).toBe('mediaCheck.error.missing');
            expect(messageKeyFor('decode-failed')).toBe('mediaCheck.error.decode-failed');
        });
    });

    describe('issueName', () => {
        it('suffixes the step name for an end image issue', () => {
            const t = (key, {name}) => `${key}:${name}`;
            expect(issueName({name: 'Step 1'}, t)).toBe('Step 1');
            expect(issueName({name: 'Step 1', role: 'reveal'}, t)).toBe('mediaCheck.revealName:Step 1');
        });

        it('names a theme background issue after the theme and the background', () => {
            const t = (key, params) => (params ? `${key}:${params.name}:${params.role}` : key);
            expect(issueName({kind: 'theme', name: 'Noël', role: 'imageBackground'}, t))
                .toBe('mediaCheck.themeName:Noël:mediaCheck.themeRole.imageBackground');
            expect(issueName({kind: 'theme', name: 'Noël', role: 'dubbingBackground'}, t))
                .toBe('mediaCheck.themeName:Noël:mediaCheck.themeRole.dubbingBackground');
        });
    });

    describe('hasIssues', () => {
        it('is true as soon as one entry is not ok', () => {
            expect(hasIssues([{code: 'ok'}, {code: 'missing'}])).toBe(true);
        });

        it('is false when every entry is ok', () => {
            expect(hasIssues([{code: 'ok'}, {code: 'ok'}])).toBe(false);
        });

        it('is false for an empty list', () => {
            expect(hasIssues([])).toBe(false);
        });
    });

    describe('checkWorkflowMedia', () => {
        it('does not send an entry whose disk stage already failed to probeAll', async () => {
            window.electronAPI.mediaCheckWorkflow.mockResolvedValue([
                {id: 's1', kind: 'step', stepId: 's1', name: 'Step 1', src: '/tmp/missing.mp4', code: 'missing'},
            ]);

            const results = await checkWorkflowMedia('wf-1');

            const probedIds = probeAll.mock.calls[0][0].map((item) => item.id);
            expect(probedIds).not.toContain('s1');
            expect(results).toEqual([
                {id: 's1', kind: 'step', stepId: 's1', name: 'Step 1', src: '/tmp/missing.mp4', code: 'missing'},
            ]);
        });

        it('sends an entry whose disk stage passed to probeAll, with a resolved type', async () => {
            window.electronAPI.mediaCheckWorkflow.mockResolvedValue([
                {id: 'a1', kind: 'audio', name: 'Track', src: '/tmp/track.mp3', code: 'ok'},
            ]);

            const results = await checkWorkflowMedia('wf-1');

            expect(probeAll).toHaveBeenCalled();
            const probedItems = probeAll.mock.calls[0][0];
            expect(probedItems).toHaveLength(1);
            expect(probedItems[0]).toEqual(expect.objectContaining({id: 'a1', type: 'audio'}));
            expect(results).toEqual([
                {id: 'a1', kind: 'audio', name: 'Track', src: '/tmp/track.mp3', type: 'audio', code: 'ok'},
            ]);
        });

        it('preserves the full entry list, including ok and failed entries, in order', async () => {
            window.electronAPI.mediaCheckWorkflow.mockResolvedValue([
                {id: 's1', kind: 'step', stepId: 's1', name: 'Step 1', src: '/tmp/missing.mp4', code: 'missing'},
                {id: 'a1', kind: 'audio', name: 'Track', src: '/tmp/track.mp3', code: 'ok'},
            ]);

            const results = await checkWorkflowMedia('wf-1');

            expect(results.map((r) => r.id)).toEqual(['s1', 'a1']);
        });
    });
});