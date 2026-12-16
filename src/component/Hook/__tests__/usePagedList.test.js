import {act, renderHook, waitFor} from '@testing-library/react';
import usePagedList from '../usePagedList';

const result = (over = {}) => ({items: [{id: 1}], total: 120, page: 1, pageSize: 50, years: [2024, 2023], tags: ['Sport'], ...over});

describe('usePagedList', () => {
    it('loads the first page and exposes the totals', async () => {
        const fetcher = jest.fn().mockResolvedValue(result());
        const {result: hook} = renderHook(() => usePagedList(fetcher, 'x-change', {query: '', year: null, tag: null}));

        await waitFor(() => expect(hook.current.loading).toBe(false));
        expect(fetcher).toHaveBeenCalledWith({query: '', year: null, tag: null, page: 1});
        expect(hook.current.items).toEqual([{id: 1}]);
        expect(hook.current.total).toBe(120);
        expect(hook.current.pages).toBe(3);
        expect(hook.current.years).toEqual([2024, 2023]);
        expect(hook.current.tags).toEqual(['Sport']);
    });

    it('debounces the text search', async () => {
        jest.useFakeTimers();
        try {
            const fetcher = jest.fn().mockResolvedValue(result());
            const {rerender} = renderHook(({query}) => usePagedList(fetcher, null, {query}), {initialProps: {query: ''}});
            await act(async () => { await Promise.resolve(); });
            expect(fetcher).toHaveBeenCalledTimes(1);

            rerender({query: 'a'});
            rerender({query: 'ab'});
            act(() => { jest.advanceTimersByTime(200); });
            expect(fetcher).toHaveBeenCalledTimes(1);
            await act(async () => { jest.advanceTimersByTime(100); });
            expect(fetcher).toHaveBeenCalledTimes(2);
            expect(fetcher).toHaveBeenLastCalledWith({query: 'ab', year: null, tag: null, page: 1});
        } finally {
            jest.useRealTimers();
        }
    });

    it('goes back to page 1 when a filter changes', async () => {
        const fetcher = jest.fn().mockImplementation(({page}) => Promise.resolve(result({page})));
        const {result: hook, rerender} = renderHook(({year}) => usePagedList(fetcher, null, {year}), {initialProps: {year: null}});
        await waitFor(() => expect(hook.current.loading).toBe(false));

        act(() => hook.current.setPage(3));
        await waitFor(() => expect(fetcher).toHaveBeenLastCalledWith(expect.objectContaining({page: 3})));
        await waitFor(() => expect(hook.current.loading).toBe(false));

        rerender({year: 2024});
        await waitFor(() => expect(fetcher).toHaveBeenLastCalledWith({query: '', year: 2024, tag: null, page: 1}));
        await waitFor(() => expect(hook.current.page).toBe(1));
        expect(fetcher.mock.calls.some(([args]) => args.year === 2024 && args.page === 3)).toBe(false);
    });

    it('ignores a stale response', async () => {
        let resolveFirst;
        const fetcher = jest.fn()
            .mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve; }))
            .mockResolvedValue(result({items: [{id: 'new'}]}));
        const {result: hook, rerender} = renderHook(({year}) => usePagedList(fetcher, null, {year}), {initialProps: {year: null}});

        rerender({year: 2023});
        await waitFor(() => expect(hook.current.items).toEqual([{id: 'new'}]));
        await act(async () => { resolveFirst(result({items: [{id: 'old'}]})); });

        expect(hook.current.items).toEqual([{id: 'new'}]);
    });

    it('reloads on the change event', async () => {
        const fetcher = jest.fn().mockResolvedValue(result());
        const {result: hook} = renderHook(() => usePagedList(fetcher, 'x-change', {}));
        await waitFor(() => expect(hook.current.loading).toBe(false));

        act(() => { document.dispatchEvent(new Event('x-change')); });

        await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
    });

    it('follows the page number returned by the server', async () => {
        const fetcher = jest.fn().mockImplementation(({page}) => Promise.resolve(result({page: Math.min(page, 3)})));
        const {result: hook} = renderHook(() => usePagedList(fetcher, null, {}));
        await waitFor(() => expect(hook.current.loading).toBe(false));

        act(() => hook.current.setPage(9));

        await waitFor(() => expect(hook.current.page).toBe(3));
        await waitFor(() => expect(hook.current.loading).toBe(false));
    });

    it('exposes the error when the fetch rejects', async () => {
        const failure = new Error('boom');
        const fetcher = jest.fn().mockRejectedValue(failure);
        const {result: hook} = renderHook(() => usePagedList(fetcher, null, {}));

        await waitFor(() => expect(hook.current.error).toBe(failure));
        expect(hook.current.loading).toBe(false);
    });
});
