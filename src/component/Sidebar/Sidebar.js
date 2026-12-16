import {useState, useEffect, useRef} from 'react';
import {useTranslation} from 'react-i18next';
import {IconBroadcast, IconList, IconMusic, IconVolume, IconDeviceTv, IconSettings, IconCalendarEvent, IconPalette, IconCloud, IconRadio} from '@tabler/icons-react';
import ExportDialog from '../Settings/ExportDialog';

function Sidebar({screen, onNavigate, sessionRunning, musicPlaying}) {
    const {t} = useTranslation();
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState(null);
    const [menuOpen, setMenuOpen] = useState(false);
    const [exportOpen, setExportOpen] = useState(false);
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

    function plural(key, n) {
        return t(`settings.importSuccess.${key}_${n === 1 ? 'one' : 'other'}`, {n});
    }

    function importSummary(imported) {
        const parts = [];
        ['meteo', 'evenements', 'films', 'hits'].forEach((key) => {
            if (imported[key]) {
                parts.push(t(`settings.importSuccess.${key}`, {debut: year(imported[key].debut), fin: year(imported[key].fin)}));
            }
        });
        const {tracks, themes, sessions, evenementsDates} = imported;
        if (evenementsDates) {
            parts.push(plural('evenementsDatesCreated', evenementsDates.created ?? 0));
            parts.push(plural('evenementsDatesUpdated', evenementsDates.updated ?? 0));
        }
        if (tracks) {
            parts.push(plural('created', tracks.created ?? 0));
            parts.push(plural('updated', tracks.updated ?? 0));
        }
        if (themes) {
            parts.push(plural('themesCreated', themes.created ?? 0));
            parts.push(plural('themesUpdated', themes.updated ?? 0));
        }
        if (typeof sessions === 'number') {
            parts.push(plural('sessions', sessions));
        }
        if (tracks?.missing > 0) {
            parts.push(plural('missing', tracks.missing));
        }
        return t('settings.importSuccess.prefix', {parts: parts.join(', ')});
    }

    async function handleImport() {
        setMenuOpen(false);
        setBusy(true);
        setMessage({type: 'info', text: t('settings.importing')});
        try {
            const result = await window.electronAPI.dataImport();
            if (result?.canceled) {
                setMessage(null);
            } else if (result?.ok) {
                setMessage({type: 'info', text: importSummary(result.imported ?? {})});
            } else {
                const known = ['invalid', 'version', 'step', 'invalid-header'];
                const code = known.includes(result?.error) ? result.error : 'generic';
                setMessage({type: 'error', text: t(`settings.importError.${code}`)});
            }
        } catch (error) {
            setMessage({type: 'error', text: t('settings.importError.generic')});
        } finally {
            setBusy(false);
        }
    }

    function handleExportItem() {
        setMenuOpen(false);
        setExportOpen(true);
    }

    function handleExported(result) {
        setExportOpen(false);
        let text = t('settings.exportSuccess', {path: result.path});
        if (result.missingTracks > 0) {
            text += ` — ${t('settings.exportSkipped', {count: result.missingTracks})}`;
        }
        setMessage({type: 'info', text});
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
                className={`nav-item nav-subitem ${screen === 'bruitages' ? 'active' : ''}`}
                onClick={() => onNavigate('bruitages')}
            >
                <IconVolume/>
                <span>{t('nav.bruitages')}</span>
            </button>
            <button
                type="button"
                className={`nav-item nav-subitem ${(screen === 'sessions' || screen === 'creation') ? 'active' : ''}`}
                onClick={() => onNavigate('sessions')}
            >
                <IconList/>
                <span>{t('nav.sessions')}</span>
            </button>
            <button
                type="button"
                className={`nav-item nav-subitem ${screen === 'evenements' ? 'active' : ''}`}
                onClick={() => onNavigate('evenements')}
            >
                <IconCalendarEvent/>
                <span>{t('nav.evenements')}</span>
            </button>
            <button
                type="button"
                className={`nav-item nav-subitem ${screen === 'meteo' ? 'active' : ''}`}
                onClick={() => onNavigate('meteo')}
            >
                <IconCloud/>
                <span>{t('nav.meteo')}</span>
            </button>
            <button
                type="button"
                className={`nav-item nav-subitem ${screen === 'radio' ? 'active' : ''}`}
                onClick={() => onNavigate('radio')}
            >
                <IconRadio/>
                <span>{t('nav.radio')}</span>
            </button>
            <button
                type="button"
                className={`nav-item nav-subitem ${screen === 'themes' ? 'active' : ''}`}
                onClick={() => onNavigate('themes')}
            >
                <IconPalette/>
                <span>{t('nav.themes')}</span>
            </button>
            <div className="sidebar-footer" ref={footerRef}>
                {menuOpen && (
                    <div className="sidebar-menu" role="menu">
                        <button type="button" role="menuitem" className="sidebar-menu-item" onClick={handleImport}>
                            {t('settings.import')}
                        </button>
                        <button type="button" role="menuitem" className="sidebar-menu-item" onClick={handleExportItem}>
                            {t('settings.export')}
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
            {exportOpen && <ExportDialog onClose={() => setExportOpen(false)} onExported={handleExported}/>}
        </nav>
    );
}

export default Sidebar;
