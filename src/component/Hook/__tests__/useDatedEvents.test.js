import {act, renderHook, waitFor} from '@testing-library/react';
import useDatedEvents from '../useDatedEvents';

describe('useDatedEvents', () => {
    beforeEach(() => {
        window.electronAPI = {datedEventsForDate: jest.fn()};
    });

    it('does not call the API without a date', () => {
        const {result} = renderHook(() => useDatedEvents(''));

        expect(window.electronAPI.datedEventsForDate).not.toHaveBeenCalled();
        expect(result.current).toEqual({data: null, loading: false, error: null});
    });

    it('loads data for a date', async () => {
        window.electronAPI.datedEventsForDate.mockResolvedValue({date: '1981-05-10', enCours: [], bientot: [], avant: []});
        const {result} = renderHook(() => useDatedEvents('1981-05-10'));

        expect(result.current.loading).toBe(true);
        await waitFor(() => expect(result.current.loading).toBe(false));
        expect(result.current.data).toEqual({date: '1981-05-10', enCours: [], bientot: [], avant: []});
        expect(window.electronAPI.datedEventsForDate).toHaveBeenCalledWith('1981-05-10');
    });

    it('exposes the error when the call rejects', async () => {
        const failure = new Error('read failure');
        window.electronAPI.datedEventsForDate.mockRejectedValue(failure);
        const {result} = renderHook(() => useDatedEvents('1981-05-10'));

        await waitFor(() => expect(result.current.error).toBe(failure));
        expect(result.current.data).toBeNull();
    });

    it('keeps the last data without calling the API while a year is being typed', async () => {
        window.electronAPI.datedEventsForDate.mockResolvedValue({date: '1981-05-10', enCours: [], bientot: [], avant: []});
        const {result, rerender} = renderHook(({date}) => useDatedEvents(date), {initialProps: {date: '1981-05-10'}});
        await waitFor(() => expect(result.current.loading).toBe(false));

        for (const partial of ['0001-08-10', '0019-08-10', '0197-08-10', '3000-01-01']) {
            rerender({date: partial});
        }

        expect(window.electronAPI.datedEventsForDate).toHaveBeenCalledTimes(1);
        expect(result.current.data).toEqual({date: '1981-05-10', enCours: [], bientot: [], avant: []});
        expect(result.current.error).toBeNull();
    });

    it('ignores a stale response when the date changed meanwhile', async () => {
        let resolveFirst;
        window.electronAPI.datedEventsForDate
            .mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve; }))
            .mockResolvedValueOnce({date: '1990-01-01', enCours: [], bientot: [], avant: []});
        const {result, rerender} = renderHook(({date}) => useDatedEvents(date), {initialProps: {date: '1981-05-10'}});

        rerender({date: '1990-01-01'});
        await waitFor(() => expect(result.current.data?.date).toBe('1990-01-01'));
        await act(async () => {
            resolveFirst({date: '1981-05-10', enCours: [], bientot: [], avant: []});
        });

        expect(result.current.data.date).toBe('1990-01-01');
    });

    it('refetches the current date on dated-events-onchange', async () => {
        window.electronAPI.datedEventsForDate.mockResolvedValue({date: '1981-05-10', enCours: [], bientot: [], avant: []});
        const {result} = renderHook(() => useDatedEvents('1981-05-10'));
        await waitFor(() => expect(result.current.loading).toBe(false));

        act(() => {
            document.dispatchEvent(new CustomEvent('dated-events-onchange'));
        });
        await waitFor(() => expect(window.electronAPI.datedEventsForDate).toHaveBeenCalledTimes(2));
        expect(window.electronAPI.datedEventsForDate).toHaveBeenLastCalledWith('1981-05-10');
    });
});
