import {act, renderHook, waitFor} from '@testing-library/react';
import useNumberOneRuns from '../useNumberOneRuns';

const RUNS = [{date: '1985-04-20', artiste: 'A', titre: 'T', semaines: 2, trackId: null}];

describe('useNumberOneRuns', () => {
    beforeEach(() => {
        window.electronAPI = {numberOneRunsFetch: jest.fn().mockResolvedValue(RUNS)};
    });

    it('is empty while loading then exposes the runs', async () => {
        const {result} = renderHook(() => useNumberOneRuns());
        expect(result.current).toEqual([]);
        await waitFor(() => expect(result.current).toEqual(RUNS));
    });

    it('reloads on historical-data-onchange', async () => {
        const {result} = renderHook(() => useNumberOneRuns());
        await waitFor(() => expect(result.current).toEqual(RUNS));

        window.electronAPI.numberOneRunsFetch.mockResolvedValue([]);
        act(() => {
            document.dispatchEvent(new CustomEvent('historical-data-onchange'));
        });
        await waitFor(() => expect(result.current).toEqual([]));
        expect(window.electronAPI.numberOneRunsFetch).toHaveBeenCalledTimes(2);
    });

    it('ignores a stale response arriving after a newer one', async () => {
        let resolveFirst;
        window.electronAPI.numberOneRunsFetch
            .mockReturnValueOnce(new Promise((resolve) => { resolveFirst = resolve; }))
            .mockResolvedValueOnce(RUNS);
        const {result} = renderHook(() => useNumberOneRuns());
        act(() => {
            document.dispatchEvent(new CustomEvent('historical-data-onchange'));
        });
        await waitFor(() => expect(result.current).toEqual(RUNS));
        await act(async () => {
            resolveFirst([]);
        });
        expect(result.current).toEqual(RUNS);
    });

    it('is empty on error', async () => {
        window.electronAPI.numberOneRunsFetch.mockRejectedValue(new Error('boom'));
        const {result} = renderHook(() => useNumberOneRuns());
        await act(async () => {});
        expect(result.current).toEqual([]);
    });

    it('does not set state after unmount', async () => {
        const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
        let resolveFetch;
        window.electronAPI.numberOneRunsFetch.mockReturnValue(new Promise((resolve) => { resolveFetch = resolve; }));
        const {result, unmount} = renderHook(() => useNumberOneRuns());
        unmount();
        await act(async () => {
            resolveFetch(RUNS);
        });
        expect(result.current).toEqual([]);
        expect(errorSpy).not.toHaveBeenCalled();
        errorSpy.mockRestore();
    });

    it('stays empty when the API is absent', () => {
        window.electronAPI = {};
        const {result} = renderHook(() => useNumberOneRuns());
        expect(result.current).toEqual([]);
    });
});
