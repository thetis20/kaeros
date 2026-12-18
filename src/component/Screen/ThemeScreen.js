import {useEffect, useRef, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {v4 as uuidv4} from 'uuid';
import {IconUpload} from '@tabler/icons-react';
import useThemes from '../Hook/useThemes';
import useNavigationGuard from '../Hook/useNavigationGuard';
import {toFileUrl} from '../../lib/mediaUrl';
import ConfirmDialog from './ConfirmDialog';
import FormDialog from '../Form/FormDialog';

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

function BackgroundField({id, label, path, file, onPick, onRemove}) {
    const {t} = useTranslation();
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
        <div style={{marginBottom: 10}}>
            <span className="field-label">{label}</span>
            <div className="file-row">
                <div className="file-thumb" style={{width: 120, height: 68, overflow: 'hidden'}}>
                    {previewSrc
                        ? <img src={previewSrc} alt={t('theme.preview', {label})}
                               style={{width: '100%', height: '100%', objectFit: 'contain'}}/>
                        : <IconUpload size={18}/>}
                </div>
                <input
                    type="file"
                    accept="image/*"
                    style={{display: 'none'}}
                    id={id}
                    onChange={(e) => {
                        const picked = e.target.files?.[0];
                        if (picked) onPick(picked);
                        e.target.value = '';
                    }}
                />
                <label className="btn btn-sm" htmlFor={id}>{filename}</label>
                {(file || path) && (
                    <button type="button" className="btn btn-sm"
                            onClick={onRemove}>{t('theme.removeBackground')}</button>
                )}
            </div>
        </div>
    );
}

function ThemeForm({theme, track, onDirty, onSaved, onCancel}) {
    const {t} = useTranslation();
    const [form, setForm] = useState(toForm(theme));
    const [nameError, setNameError] = useState(null);
    const [saveError, setSaveError] = useState(false);
    const [dirty, setDirty] = useState(false);
    const idPrefix = `theme-${theme.id}`;

    function change(patch) {
        setForm((current) => ({...current, ...patch}));
        setDirty(true);
    }

    function save() {
        if (isBlank(form.name)) {
            setNameError(t('theme.error.name'));
            return false;
        }
        setNameError(null);
        setSaveError(false);
        const payload = {id: theme.id, name: form.name.trim()};
        if (form.imageFile) payload.imageBackgroundFile = form.imageFile;
        else payload.imageBackground = form.imageBackground;
        if (form.dubbingFile) payload.dubbingBackgroundFile = form.dubbingFile;
        else payload.dubbingBackground = form.dubbingBackground;
        Promise.resolve(window.electronAPI.themeSave(payload)).then(onSaved, () => setSaveError(true));
        return true;
    }

    track({dirty, save});
    useEffect(() => {
        onDirty(dirty);
    }, [dirty]);

    return (
        <form onSubmit={(e) => {
            e.preventDefault();
            save();
        }}>
            <div style={{marginBottom: 10}}>
                <label htmlFor={`${idPrefix}-name`} className="field-label">{t('theme.name')}</label>
                <input
                    type="text"
                    id={`${idPrefix}-name`}
                    style={{width: '100%'}}
                    className={nameError ? 'is-invalid' : undefined}
                    value={form.name}
                    onChange={(e) => {
                        change({name: e.target.value});
                        setNameError(null);
                    }}
                />
                {nameError && <div className="invalid-feedback">{nameError}</div>}
            </div>
            <BackgroundField
                id={`${idPrefix}-image`}
                label={t('theme.imageBackground')}
                path={form.imageBackground}
                file={form.imageFile}
                onPick={(file) => change({imageFile: file})}
                onRemove={() => change({imageFile: null, imageBackground: null})}
            />
            <BackgroundField
                id={`${idPrefix}-dubbing`}
                label={t('theme.dubbingBackground')}
                path={form.dubbingBackground}
                file={form.dubbingFile}
                onPick={(file) => change({dubbingFile: file})}
                onRemove={() => change({dubbingFile: null, dubbingBackground: null})}
            />
            {saveError && <div className="invalid-feedback" role="alert">{t('theme.saveError')}</div>}
            <div className="form-dialog-actions">
                <button type="button" className="btn" onClick={onCancel}>{t('theme.cancel')}</button>
                <button type="submit" className="btn btn-accent-solid">{t('theme.save')}</button>
            </div>
        </form>
    );
}

function ThemeScreen({guardRef}) {
    const {t} = useTranslation();
    const themes = useThemes();
    const [dialog, setDialog] = useState(null);
    const [removing, setRemoving] = useState(null);
    const [removeError, setRemoveError] = useState(false);
    const [dirty, setDirty] = useState(false);
    const formState = useRef(null);

    useNavigationGuard(guardRef, {
        isDirty: () => Boolean(dialog && dirty),
        save: () => (dialog && formState.current ? formState.current.save() : true),
    });

    function closeDialog() {
        formState.current = null;
        setDirty(false);
        setDialog(null);
    }

    function remove() {
        const theme = removing;
        setRemoving(null);
        setRemoveError(false);
        Promise.resolve(window.electronAPI.themeRemove(theme.id)).catch(() => setRemoveError(true));
    }

    return (
        <div className="content">


            <div className="top-bar" style={{flex: 1, display: "flex", justifyContent: "space-between"}}>
                <div>
                    <p className="screen-title">{t('theme.title')}</p>
                    <p className="screen-sub">{t('theme.subtitle')}</p>
                </div>

                <div style={{marginBottom: 16}}>
                    <button type="button" className="btn btn-outline-secondary"
                            onClick={() => setDialog({mode: 'add', id: uuidv4()})}>{t('theme.create')}</button>
                </div>
            </div>

            {removeError && <div className="invalid-feedback" role="alert">{t('theme.saveError')}</div>}
            {themes.length === 0 && <p className="screen-sub">{t('theme.empty')}</p>}
            <div className="step-list">
                {themes.map((theme) => (
                    <div className="step-row" key={theme.id}>
                        <span className="step-name">{theme.name}</span>
                        <button type="button" className="btn btn-sm"
                                onClick={() => setDialog({mode: 'edit', theme})}>{t('adminList.edit')}</button>
                        <button type="button" className="btn btn-sm"
                                onClick={() => setRemoving(theme)}>{t('theme.delete')}</button>
                    </div>
                ))}
            </div>

            {dialog && (
                <FormDialog
                    title={dialog.mode === 'add' ? t('theme.createTitle') : t('theme.editTitle')}
                    dirty={dirty}
                    onSave={() => formState.current?.save()}
                    onClose={closeDialog}
                >
                    {({requestClose}) => (
                        <ThemeForm
                            key={dialog.mode === 'add' ? dialog.id : dialog.theme.id}
                            theme={dialog.mode === 'add' ? {id: dialog.id} : dialog.theme}
                            track={(state) => {
                                formState.current = state;
                            }}
                            onDirty={setDirty}
                            onSaved={closeDialog}
                            onCancel={requestClose}
                        />
                    )}
                </FormDialog>
            )}
            {removing && (
                <ConfirmDialog
                    title={t('theme.confirm.title')}
                    message={t('theme.confirm.message', {name: removing.name})}
                    confirmLabel={t('theme.delete')}
                    cancelLabel={t('theme.cancel')}
                    onConfirm={remove}
                    onCancel={() => setRemoving(null)}
                />
            )}
        </div>
    );
}

export default ThemeScreen;
