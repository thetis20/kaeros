import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { v4 as uuidv4 } from 'uuid';
import { IconUpload } from '@tabler/icons-react';
import useThemes from '../Hook/useThemes';
import useNavigationGuard from '../Hook/useNavigationGuard';
import { toFileUrl } from '../../lib/mediaUrl';
import ConfirmDialog from './ConfirmDialog';

const isBlank = (v) => v === undefined || v === null || String(v).trim() === '';

function toForm(theme) {
    return {
        name: theme?.name ?? '',
        imageBackground: theme?.imageBackground ?? null,
        imageFile: null,
        dubbingBackground: theme?.dubbingBackground ?? null,
        dubbingFile: null,
    };
}

function BackgroundField({ id, label, path, file, onPick, onRemove }) {
    const { t } = useTranslation();
    const [objectUrl, setObjectUrl] = useState(null);

    useEffect(() => {
        if (!file) {
            setObjectUrl(null);
            return undefined;
        }
        const url = URL.createObjectURL(file);
        setObjectUrl(url);
        return () => {
            if (URL.revokeObjectURL) URL.revokeObjectURL(url);
        };
    }, [file]);

    const previewSrc = file ? objectUrl : (path ? toFileUrl(path) : null);
    const filename = file ? file.name : (path ? path.split(/[\\/]/).pop() : t('theme.noFile'));

    return (
        <div style={{ marginBottom: 10 }}>
            <span className="field-label">{label}</span>
            <div className="file-row">
                <div className="file-thumb" style={{ width: 120, height: 68, overflow: 'hidden' }}>
                    {previewSrc
                        ? <img src={previewSrc} alt={t('theme.preview', { label })} style={{ width: '100%', height: '100%', objectFit: 'contain' }}/>
                        : <IconUpload size={18}/>}
                </div>
                <input
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    id={id}
                    onChange={(e) => {
                        const picked = e.target.files?.[0];
                        if (picked) onPick(picked);
                        e.target.value = '';
                    }}
                />
                <label className="btn btn-sm" htmlFor={id}>{filename}</label>
                {(file || path) && (
                    <button type="button" className="btn btn-sm" onClick={onRemove}>{t('theme.removeBackground')}</button>
                )}
            </div>
        </div>
    );
}

function ThemeCard({ theme, isNew, track, onCancel }) {
    const { t } = useTranslation();
    const [form, setForm] = useState(toForm(theme));
    const [nameError, setNameError] = useState(null);
    const [saveError, setSaveError] = useState(false);
    const [dirty, setDirty] = useState(false);
    const [confirming, setConfirming] = useState(false);
    const idPrefix = `theme-${theme.id}`;

    useEffect(() => {
        setForm(toForm(theme));
        setNameError(null);
        setDirty(false);
    }, [theme.updatedAt]);

    function change(patch) {
        setForm((current) => ({ ...current, ...patch }));
        setDirty(true);
    }

    function save() {
        if (isBlank(form.name)) {
            setNameError(t('theme.error.name'));
            return false;
        }
        setNameError(null);
        setSaveError(false);
        const payload = { id: theme.id, name: form.name.trim() };
        if (form.imageFile) payload.imageBackgroundFile = form.imageFile;
        else payload.imageBackground = form.imageBackground;
        if (form.dubbingFile) payload.dubbingBackgroundFile = form.dubbingFile;
        else payload.dubbingBackground = form.dubbingBackground;
        Promise.resolve(window.electronAPI.themeSave(payload)).catch(() => setSaveError(true));
        setDirty(false);
        return true;
    }

    function remove() {
        setConfirming(false);
        Promise.resolve(window.electronAPI.themeRemove(theme.id)).catch(() => setSaveError(true));
    }

    track({ dirty, save });

    return (
        <form className="card" style={{ marginBottom: 16 }} onSubmit={(e) => { e.preventDefault(); save(); }}>
            <div style={{ marginBottom: 10 }}>
                <label htmlFor={`${idPrefix}-name`} className="field-label">{t('theme.name')}</label>
                <input
                    type="text"
                    id={`${idPrefix}-name`}
                    style={{ width: '100%' }}
                    className={nameError ? 'is-invalid' : undefined}
                    value={form.name}
                    onChange={(e) => { change({ name: e.target.value }); setNameError(null); }}
                />
                {nameError && <div className="invalid-feedback">{nameError}</div>}
            </div>
            <BackgroundField
                id={`${idPrefix}-image`}
                label={t('theme.imageBackground')}
                path={form.imageBackground}
                file={form.imageFile}
                onPick={(file) => change({ imageFile: file })}
                onRemove={() => change({ imageFile: null, imageBackground: null })}
            />
            <BackgroundField
                id={`${idPrefix}-dubbing`}
                label={t('theme.dubbingBackground')}
                path={form.dubbingBackground}
                file={form.dubbingFile}
                onPick={(file) => change({ dubbingFile: file })}
                onRemove={() => change({ dubbingFile: null, dubbingBackground: null })}
            />
            {saveError && <div className="invalid-feedback" role="alert">{t('theme.saveError')}</div>}
            <button type="submit" className="btn btn-accent-solid">{t('theme.save')}</button>
            {isNew
                ? <button type="button" className="btn btn-sm" style={{ marginLeft: 8 }} onClick={onCancel}>{t('theme.cancel')}</button>
                : <button type="button" className="btn btn-sm" style={{ marginLeft: 8 }} onClick={() => setConfirming(true)}>{t('theme.delete')}</button>}
            {confirming && (
                <ConfirmDialog
                    title={t('theme.confirm.title')}
                    message={t('theme.confirm.message', { name: theme.name })}
                    confirmLabel={t('theme.delete')}
                    cancelLabel={t('theme.cancel')}
                    onConfirm={remove}
                    onCancel={() => setConfirming(false)}
                />
            )}
        </form>
    );
}

function ThemeScreen({ guardRef }) {
    const { t } = useTranslation();
    const themes = useThemes();
    const [creating, setCreating] = useState(null);
    const cards = useRef({});

    useEffect(() => {
        if (creating && themes.some((theme) => theme.id === creating.id)) setCreating(null);
    }, [themes]);

    const track = (key) => (state) => { cards.current[key] = state; };

    useEffect(() => {
        const ids = new Set(themes.map((theme) => theme.id));
        if (creating) ids.add(creating.id);
        Object.keys(cards.current).forEach((key) => {
            if (!ids.has(key)) delete cards.current[key];
        });
    });

    useNavigationGuard(guardRef, {
        isDirty: () => Object.values(cards.current).some((c) => c.dirty),
        save: () => Object.values(cards.current).filter((c) => c.dirty).every((c) => c.save()),
    });

    function startCreating() {
        setCreating({ id: uuidv4() });
    }

    return (
        <div className="content">
            <p className="screen-title">{t('theme.title')}</p>
            <p className="screen-sub">{t('theme.subtitle')}</p>

            <div style={{ marginBottom: 16 }}>
                <button type="button" className="btn btn-accent-solid" disabled={creating !== null} onClick={startCreating}>{t('theme.create')}</button>
            </div>

            {creating && (
                <ThemeCard
                    key={creating.id}
                    theme={{ id: creating.id }}
                    isNew
                    track={track(creating.id)}
                    onCancel={() => setCreating(null)}
                />
            )}
            {themes.length === 0 && !creating && <p className="screen-sub">{t('theme.empty')}</p>}
            {themes.map((theme) => (
                <ThemeCard key={theme.id} theme={theme} track={track(theme.id)}/>
            ))}
        </div>
    );
}

export default ThemeScreen;
