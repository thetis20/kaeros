import {useState, useEffect, useRef} from 'react';
import {useTranslation} from 'react-i18next';
import {IconBroadcast, IconList, IconMusic, IconDeviceTv, IconSettings} from '@tabler/icons-react';

function Sidebar({screen, onNavigate, sessionRunning, musicPlaying}) {
    const {t} = useTranslation();
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState(null);
    const [menuOpen, setMenuOpen] = useState(false);
    const footerRef = useRef(null);

    useEffect(() => {
        if (!menuOpen) {
            return undefined;
        }
        function handlePointer(event) {
            if (footerRef.current && !footerRef.current.contains(event.target)) {
                setMenuOpen(false);
            }
        }
        function handleKey(event) {
            if (event.key === 'Escape') {
                setMenuOpen(false);
            }
        }
        document.addEventListener('mousedown', handlePointer);
        document.addEventListener('keydown', handleKey);
        return () => {
            document.removeEventListener('mousedown', handlePointer);
            document.removeEventListener('keydown', handleKey);
        };
    }, [menuOpen]);

    function year(value) {
        return value ? String(value).slice(0, 4) : '—';
    }

    async function handleImport() {
        setMenuOpen(false);
        if (!window.electronAPI?.historicalDataImport) {
            return;
        }
        setBusy(true);
        setMessage({type: 'info', text: t('settings.importing')});
        try {
            const result = await window.electronAPI.historicalDataImport();
            if (result?.canceled) {
                setMessage(null);
            } else if (result?.ok) {
                const {meteo, evenements, films, musique} = result.manifest ?? {};
                const text = t('settings.importSuccess', {
                    meteoDebut: year(meteo?.debut),
                    meteoFin: year(meteo?.fin),
                    evtDebut: year(evenements?.debut),
                    evtFin: year(evenements?.fin),
                });
                const filmsText = films
                    ? t('settings.importSuccessFilms', {debut: year(films.debut), fin: year(films.fin)})
                    : '';
                const musiqueText = musique
                    ? t('settings.importSuccessMusique', {debut: year(musique.debut), fin: year(musique.fin)})
                    : '';
                setMessage({type: 'info', text: text + filmsText + musiqueText});
            } else {
                const code = ['invalid', 'version'].includes(result?.error) ? result.error : 'generic';
                setMessage({type: 'error', text: t(`settings.importError.${code}`)});
            }
        } catch (error) {
            setMessage({type: 'error', text: t('settings.importError.generic')});
        } finally {
            setBusy(false);
        }
    }

    function handleUninstallItem() {
        setMenuOpen(false);
        handleUninstall();
    }

    async function handleUninstall() {
        setBusy(true);
        setMessage(null);
        try {
            const result = await window.electronAPI.appUninstall();
            if (result?.canceled) {
                return;
            }
            if (!result?.ok) {
                setMessage({type: 'error', text: `${t('uninstall.error')}${result?.error ? ` : ${result.error}` : ''}`});
            } else if (result.mode === 'data-only') {
                setMessage({type: 'info', text: t('uninstall.dataOnly')});
            }
        } catch (error) {
            setMessage({type: 'error', text: `${t('uninstall.error')} : ${error?.message ?? error}`});
        } finally {
            setBusy(false);
        }
    }

    return (
        <nav className="sidebar">
            <div className="brand">Kaeros</div>
            <button
                type="button"
                className={`nav-item ${screen === 'regie' ? 'active' : ''}`}
                onClick={() => onNavigate('regie')}
            >
                <IconBroadcast/>
                <span style={{flex: 1, textAlign: 'left'}}>{t('nav.regie')}</span>
                {sessionRunning && <span className="nav-tag" title={t('nav.tag.session')}><IconDeviceTv size={14}/></span>}
                {musicPlaying && <span className="nav-tag" title={t('nav.tag.music')}><IconMusic size={14}/></span>}
            </button>
            <div className="nav-category">{t('nav.library')}</div>
            <button
                type="button"
                className={`nav-item nav-subitem ${screen === 'musique' ? 'active' : ''}`}
                onClick={() => onNavigate('musique')}
            >
                <IconMusic/>
                <span>{t('nav.musique')}</span>
            </button>
            <button
                type="button"
                className={`nav-item nav-subitem ${(screen === 'sessions' || screen === 'creation') ? 'active' : ''}`}
                onClick={() => onNavigate('sessions')}
            >
                <IconList/>
                <span>{t('nav.sessions')}</span>
            </button>
            <div className="sidebar-footer" ref={footerRef}>
                {menuOpen && (
                    <div className="sidebar-menu" role="menu">
                        <button type="button" role="menuitem" className="sidebar-menu-item" onClick={handleImport}>
                            {t('settings.importCetaitIci')}
                        </button>
                        <button type="button" role="menuitem" className="sidebar-menu-item" onClick={handleUninstallItem}>
                            {t('uninstall.button')}
                        </button>
                    </div>
                )}
                <button
                    type="button"
                    className="nav-item nav-item-discreet"
                    aria-haspopup="menu"
                    aria-expanded={menuOpen}
                    disabled={busy}
                    onClick={() => setMenuOpen((open) => !open)}
                >
                    <IconSettings size={14}/>
                    <span>{t('settings.title')}</span>
                </button>
                {message && (
                    <p className={`sidebar-message ${message.type === 'error' ? 'sidebar-message-error' : ''}`} role={message.type === 'error' ? 'alert' : 'status'}>
                        {message.text}
                    </p>
                )}
            </div>
        </nav>
    );
}

export default Sidebar;
