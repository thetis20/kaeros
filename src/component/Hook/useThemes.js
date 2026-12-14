import { useState, useEffect } from 'react';

function useThemes() {
    const [themes, setThemes] = useState([])

    function handleTheme(event) {
        setThemes(event.detail)
    }

    useEffect(() => {
        window.electronAPI.themeFetch()
        document.addEventListener('theme-onchange', handleTheme);
        return () => {
            document.removeEventListener('theme-onchange', handleTheme);
        }
    }, []);

    return themes
}

export default useThemes;
