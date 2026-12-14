import {act, renderHook} from '@testing-library/react';
import useThemes from '../useThemes';

describe('useThemes', () => {
    beforeEach(() => {
        window.electronAPI = {themeFetch: jest.fn()};
    });

    it('starts empty and requests themes on mount', () => {
        const {result} = renderHook(() => useThemes());

        expect(result.current).toEqual([]);
        expect(window.electronAPI.themeFetch).toHaveBeenCalledTimes(1);
    });

    it('updates when theme-onchange fires', () => {
        const {result} = renderHook(() => useThemes());
        act(() => {
            document.dispatchEvent(new CustomEvent('theme-onchange', {detail: [{id: 'theme1'}]}));
        });

        expect(result.current).toEqual([{id: 'theme1'}]);
    });

    it('stops listening after unmount', () => {
        const {result, unmount} = renderHook(() => useThemes());
        unmount();

        expect(() => {
            document.dispatchEvent(new CustomEvent('theme-onchange', {detail: [{id: 'theme1'}]}));
        }).not.toThrow();
        expect(result.current).toEqual([]);
    });
});
