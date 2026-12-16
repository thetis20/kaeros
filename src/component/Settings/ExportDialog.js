import 'react';
import {useEffect, useRef, useState} from 'react';
import {useTranslation} from 'react-i18next';
import MediaErrorDialog from '../Screen/MediaErrorDialog';

const ITEMS = ['meteo', 'hits', 'evenementsDates', 'musiques', 'bruitages', 'themes'];
const COUNTED = ['evenementsDates', 'musiques', 'bruitages', 'themes'];

function isAvailable(options, item) {
    if (COUNTED.includes(item)) {
        return options[item] > 0;
    }
    return options[item] === true;
}

function ExportDialog({onClose, onExported}) {
    const {t} = useTranslation();
    const cancelButtonRef = useRef(null);
    const [options, setOptions] = useState(null);
    const [selected, setSelected] = useState([]);
    const [sessionsChecked, setSessionsChecked] = useState(false);
    const [sessionIds, setSessionIds] = useState([]);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);
    const [issues, setIssues] = useState([]);

    useEffect(() => {
        cancelButtonRef.current?.focus();
    }, []);

    useEffect(() => {
        let active = true;
        Promise.resolve(window.electronAPI.dataExportOptions())
            .then((result) => {
                if (active) setOptions(result ?? {});
            })
            .catch(() => {
                if (active) setError(t('settings.exportDialog.error.generic'));
            });
        return () => {
            active = false;
        };
    }, [t]);

    const sessions = options?.sessions ?? [];
    const sessionsAvailable = sessions.length > 0;
    const hasSelection = selected.length > 0 || sessionsChecked;
    const sessionsIncomplete = sessionsChecked && sessionIds.length === 0;
    const canExport = !busy && options !== null && hasSelection && !sessionsIncomplete;

    function handleKeyDown(event) {
        event.stopPropagation();
        if (event.key === 'Escape') {
            onClose();
        }
    }

    function toggleItem(item) {
        setSelected((current) => (current.includes(item) ? current.filter((entry) => entry !== item) : [...current, item]));
    }

    function toggleSessions() {
        if (sessionsChecked) {
            setSessionsChecked(false);
            return;
        }
        setSessionsChecked(true);
        setSessionIds(sessions.map((session) => session.id));
    }

    function toggleSession(id) {
        setSessionIds((current) => (current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id]));
    }

    async function handleExport() {
        if (!canExport) return;
        setBusy(true);
        setError(null);
        try {
            const result = await window.electronAPI.dataExport({
                items: ITEMS.filter((item) => selected.includes(item)),
                sessionIds: sessionsChecked ? sessionIds : [],
            });
            if (result?.ok) {
                onExported(result);
            } else if (result?.canceled) {
                // rien à afficher
            } else if (result?.issues) {
                setIssues(result.issues);
            } else {
                const code = ['empty', 'write'].includes(result?.error) ? result.error : 'generic';
                setError(t(`settings.exportDialog.error.${code}`));
            }
        } catch (e) {
            setError(t('settings.exportDialog.error.generic'));
        } finally {
            setBusy(false);
        }
    }

    function renderItem(item) {
        const available = options !== null && isAvailable(options, item);
        const label = COUNTED.includes(item)
            ? t(`settings.exportDialog.${item}`, {count: options?.[item] ?? 0})
            : t(`settings.exportDialog.${item}`);
        return (
            <label key={item} style={{display: 'flex', alignItems: 'center', gap: 8, opacity: available ? 1 : 0.55}}>
                <input
                    type="checkbox"
                    checked={available && selected.includes(item)}
                    disabled={!available || busy}
                    onChange={() => toggleItem(item)}
                />
                <span>{label}</span>
                {options !== null && !available && (
                    <span style={{fontSize: 12, color: 'var(--text-muted)'}}>{t('settings.exportDialog.unavailable')}</span>
                )}
            </label>
        );
    }

    return (
        <>
            <div className="confirm-dialog-overlay" onClick={onClose} onKeyDown={handleKeyDown}>
                <div className="confirm-dialog-box" role="dialog" aria-modal="true" aria-label={t('settings.exportDialog.title')} onClick={(e) => e.stopPropagation()}>
                    <h3>{t('settings.exportDialog.title')}</h3>
                    <p>{t('settings.exportDialog.message')}</p>
                    {options === null && !error && <p role="status">{t('settings.exportDialog.loading')}</p>}
                    {options !== null && (
                        <div style={{display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 12}}>
                            {ITEMS.map(renderItem)}
                            <label style={{display: 'flex', alignItems: 'center', gap: 8, opacity: sessionsAvailable ? 1 : 0.55}}>
                                <input
                                    type="checkbox"
                                    checked={sessionsAvailable && sessionsChecked}
                                    disabled={!sessionsAvailable || busy}
                                    onChange={toggleSessions}
                                />
                                <span>{t('settings.exportDialog.sessions')}</span>
                                {!sessionsAvailable && (
                                    <span style={{fontSize: 12, color: 'var(--text-muted)'}}>{t('settings.exportDialog.unavailable')}</span>
                                )}
                            </label>
                            {sessionsChecked && (
                                <div role="group" aria-label={t('settings.exportDialog.sessionList')} style={{marginLeft: 24, display: 'flex', flexDirection: 'column', gap: 4}}>
                                    <div style={{display: 'flex', gap: 6}}>
                                        <button type="button" className="btn btn-sm" onClick={() => setSessionIds(sessions.map((session) => session.id))}>
                                            {t('settings.exportDialog.all')}
                                        </button>
                                        <button type="button" className="btn btn-sm" onClick={() => setSessionIds([])}>
                                            {t('settings.exportDialog.none')}
                                        </button>
                                    </div>
                                    {sessions.map((session) => (
                                        <label key={session.id} style={{display: 'flex', alignItems: 'center', gap: 8}}>
                                            <input
                                                type="checkbox"
                                                checked={sessionIds.includes(session.id)}
                                                disabled={busy}
                                                onChange={() => toggleSession(session.id)}
                                            />
                                            <span>{session.name}</span>
                                        </label>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                    {busy && <p role="status">{t('settings.exportDialog.exporting')}</p>}
                    {error && <div role="alert" className="media-banner-error">{error}</div>}
                    <div className="confirm-dialog-actions">
                        <button type="button" className="btn" ref={cancelButtonRef} onClick={onClose}>{t('settings.exportDialog.cancel')}</button>
                        <button type="button" className="btn btn-accent" disabled={!canExport} onClick={handleExport}>{t('settings.exportDialog.submit')}</button>
                    </div>
                </div>
            </div>
            {issues.length > 0 && <MediaErrorDialog issues={issues} onClose={() => setIssues([])}/>}
        </>
    );
}

export default ExportDialog;
