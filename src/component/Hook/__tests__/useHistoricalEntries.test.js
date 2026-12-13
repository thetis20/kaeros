import {act, renderHook, waitFor} from '@testing-library/react';
import useHistoricalEntries from '../useHistoricalEntries';

describe('useHistoricalEntries', () => {
    beforeEach(() => {
        window.electronAPI = {historicalEntriesFetch: jest.fn()};
    });

    it('does not call the API without a date', () => {
        const {result} = renderHook(() => useHistoricalEntries(''));

        expect(window.electronAPI.historicalEntriesFetch).not.toHaveBeenCalled();
        expect(result.current).toEqual({data: null, loading: false, error: null});
    });

    it('loads entries for a date', async () => {
        const entries = {date: '1981-05-10', meteo: null, evenements: [], films: [], hit: null};
        window.electronAPI.historicalEntriesFetch.mockResolvedValue(entries);
        const {result} = renderHook(() => useHistoricalEntries('1981-05-10'));

        await waitFor(() => expect(result.current.loading).toBe(false));
        expect(result.current.data).toEqual(entries);
        expect(window.electronAPI.historicalEntriesFetch).toHaveBeenCalledWith('1981-05-10');
    });

    it('exposes the error when the call rejects', async () => {
        const failure = new Error('read failure');
        window.electronAPI.historicalEntriesFetch.mockRejectedValue(failure);
        const {result} = renderHook(() => useHistoricalEntries('1981-05-10'));

        await waitFor(() => expect(result.current.error).toBe(failure));
    });

    it('refetches when historical data changes', async () => {
        window.electronAPI.historicalEntriesFetch.mockResolvedValue({date: '1981-05-10'});
        const {result} = renderHook(() => useHistoricalEntries('1981-05-10'));
        await waitFor(() => expect(result.current.loading).toBe(false));

        act(() => {
            document.dispatchEvent(new CustomEvent('historical-data-onchange', {detail: {}}));
        });

        await waitFor(() => expect(window.electronAPI.historicalEntriesFetch).toHaveBeenCalledTimes(2));
    });
});
