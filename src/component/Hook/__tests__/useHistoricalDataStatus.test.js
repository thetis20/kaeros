import {act, renderHook, waitFor} from '@testing-library/react';
import useHistoricalDataStatus from '../useHistoricalDataStatus';

describe('useHistoricalDataStatus', () => {
    beforeEach(() => {
        window.electronAPI = {historicalDataStatus: jest.fn().mockResolvedValue({imported: false, manifest: null})};
    });

    it('is null while loading then exposes the status', async () => {
        const {result} = renderHook(() => useHistoricalDataStatus());
        expect(result.current).toBeNull();
        await waitFor(() => expect(result.current).toEqual({imported: false, manifest: null}));
    });

    it('refetches on historical-data-onchange', async () => {
        const {result} = renderHook(() => useHistoricalDataStatus());
        await waitFor(() => expect(result.current).not.toBeNull());

        window.electronAPI.historicalDataStatus.mockResolvedValue({imported: true, manifest: {version: 1}});
        act(() => {
            document.dispatchEvent(new CustomEvent('historical-data-onchange'));
        });
        await waitFor(() => expect(result.current.imported).toBe(true));
        expect(window.electronAPI.historicalDataStatus).toHaveBeenCalledTimes(2);
    });

    it('stays null when the API is absent', () => {
        window.electronAPI = {};
        const {result} = renderHook(() => useHistoricalDataStatus());
        expect(result.current).toBeNull();
    });
});
