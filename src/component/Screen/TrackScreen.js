import {useMemo, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {IconUpload} from '@tabler/icons-react';
import useTracks from '../Hook/useTracks';
import useNumberOneRuns from '../Hook/useNumberOneRuns';
import useTags from '../Hook/useTags';
import useMediaPreview from '../Hook/useMediaPreview';
import useNavigationGuard from '../Hook/useNavigationGuard';
import TagMultiSelect from '../Tag/TagMultiSelect';
import DurationInput from '../Form/DurationInput';
import FormDialog from '../Form/FormDialog';
import {getFilename, hasSource, resolveAutoFillName} from '../../lib/filename';
import {withNumberOnes} from '../../lib/numberOnes';
import {trackLabel} from '../../lib/trackLabel';
import {usedTags} from '../../lib/usedTags';

const EMPTY_FORM = {name: '', tags: [], startOffsetMs: 0};
const isBlank = (v) => v === undefined || v === null || String(v).trim() === '';

function TrackScreen({kind, guardRef}) {
    const {t} = useTranslation();
    const i18nKey = kind === 'musique' ? 'musique' : 'bruitage';
    const tracks = useTracks();
    const numberOneRuns = useNumberOneRuns();
    const displayById = useMemo(() => new Map(withNumberOnes(tracks, numberOneRuns).map((track) => [track.id, track])), [tracks, numberOneRuns]);
    const tags = useTags();
    const [activeTag, setActiveTag] = useState('all');
    const [value, setValue] = useState(EMPTY_FORM);
    const [errors, setErrors] = useState({});
    const [dirty, setDirty] = useState(false);
    const [dialog, setDialog] = useState(null);
    const {mediaRef: previewRef, play} = useMediaPreview();

    function testPlayback() {
        play(value);
    }

    const kindTracks = tracks.filter((track) => (track.kind ?? 'musique') === kind);
    const visibleTags = usedTags(kindTracks, tags);
    const effectiveTag = visibleTags.some((tag) => tag.id === activeTag) ? activeTag : 'all';
    const filtered = kindTracks.filter((track) => effectiveTag === 'all' || (track.tags ?? []).includes(effectiveTag));

    function changeField(field, fieldValue) {
        setDirty(true);
        setValue({...value, [field]: fieldValue});
        if (errors[field]) setErrors({...errors, [field]: undefined});
    }

    function prefillName() {
        if (value.name && value.name.trim()) return;
        if (isBlank(value.artiste) || isBlank(value.titre)) return;
        setValue((current) => (current.name && current.name.trim() ? current : {
            ...current,
            name: `${current.artiste.trim()} — ${current.titre.trim()}`
        }));
    }

    function resolveTag(id) {
        return tags.find((tag) => tag.id === id);
    }

    function handleFile(e) {
        const file = e.target.files[0];
        if (!file) return;
        const name = resolveAutoFillName(value.name, undefined, file.name);
        setDirty(true);
        setValue({...value, file, name});
        if (errors.src) setErrors({...errors, src: undefined});
    }

    function validate(value) {
        const errors = {};
        if (!value.name || !value.name.trim()) errors.name = t('musique.form.error.name');
        if (!hasSource(value)) errors.src = t('musique.form.error.src');
        if (value.startOffsetMs !== undefined && value.startOffsetMs !== '' && (!Number.isInteger(Number(value.startOffsetMs)) || Number(value.startOffsetMs) < 0)) {
            errors.startOffsetMs = t('musique.form.error.startOffset');
        }
        if (kind === 'musique') {
            if (!isBlank(value.annee) && (!/^\d+$/.test(String(value.annee).trim()) || Number(value.annee) < 1900 || Number(value.annee) > 2100)) {
                errors.annee = t('musique.form.error.annee');
            }
        }
        return errors;
    }

    function buildPayload() {
        const payload = {...value, kind};
        if (kind === 'musique' && !isBlank(payload.annee)) payload.annee = Number(payload.annee);
        return payload;
    }

    function save() {
        const validationErrors = validate(value);
        if (Object.keys(validationErrors).length) {
            setErrors(validationErrors);
            return false;
        }
        setErrors({});
        window.electronAPI.trackSave(buildPayload());
        setValue(EMPTY_FORM);
        setDirty(false);
        setDialog(null);
        return true;
    }

    function onSubmit(e) {
        e.preventDefault();
        save();
    }

    useNavigationGuard(guardRef, {isDirty: () => dirty, save});

    function edit(track) {
        const {datePremiereN1, semainesN1, ...editable} = track;
        setValue({...editable, kind, tags: track.tags ?? []});
        setErrors({});
        setDirty(false);
        setDialog({mode: 'edit'});
    }

    function openAdd() {
        setValue(EMPTY_FORM);
        setErrors({});
        setDirty(false);
        setDialog({mode: 'add'});
    }

    function closeDialog() {
        setValue(EMPTY_FORM);
        setErrors({});
        setDirty(false);
        setDialog(null);
    }

    function remove(track) {
        window.electronAPI.trackRemove(track.id);
    }

    const dialogTitle = dialog?.mode === 'edit'
        ? t(kind === 'musique' ? 'musique.form.editTitle' : 'bruitage.editTitle')
        : t(kind === 'musique' ? 'musique.form.title' : 'bruitage.formTitle');

    return (
        <div className="content">
            <div className="top-bar">
                <p className="screen-title">{t(`${i18nKey}.title`)}</p>
                <button
                    type="button"
                    className="btn btn-outline-secondary"
                    style={{marginBottom: 16}}
                    onClick={openAdd}>{t(kind === 'musique' ? 'musique.add' : 'bruitage.add')}</button>
            </div>
            {dialog && (
                <FormDialog title={dialogTitle} dirty={dirty} onSave={save} onClose={closeDialog}>
                    {({requestClose}) => (
                        <form onSubmit={onSubmit}>
                            <label htmlFor="track-name" className="field-label">{t('musique.form.name')}</label>
                            <input
                                type="text"
                                id="track-name"
                                style={{width: '100%', marginBottom: 10}}
                                className={errors.name ? 'is-invalid' : ''}
                                value={value.name}
                                onChange={(e) => {
                                    setDirty(true);
                                    setValue({...value, name: e.target.value});
                                    if (errors.name) setErrors({...errors, name: undefined});
                                }}
                            />
                            {errors.name && <div className="invalid-feedback">{errors.name}</div>}

                            {kind === 'musique' && (
                                <div>
                                    <label htmlFor="track-artiste"
                                           className="field-label">{t('musique.form.artiste')}</label>
                                    <input type="text" id="track-artiste" style={{width: '100%', marginBottom: 10}}
                                           value={value.artiste ?? ''}
                                           onChange={(e) => changeField('artiste', e.target.value)}
                                           onBlur={prefillName}/>
                                    <label htmlFor="track-titre"
                                           className="field-label">{t('musique.form.titre')}</label>
                                    <input type="text" id="track-titre" style={{width: '100%', marginBottom: 10}}
                                           value={value.titre ?? ''}
                                           onChange={(e) => changeField('titre', e.target.value)} onBlur={prefillName}/>
                                    <label htmlFor="track-annee"
                                           className="field-label">{t('musique.form.annee')}</label>
                                    <input type="number" id="track-annee" style={{width: '100%', marginBottom: 10}}
                                           className={errors.annee ? 'is-invalid' : ''} value={value.annee ?? ''}
                                           onChange={(e) => changeField('annee', e.target.value)}/>
                                    {errors.annee && <div className="invalid-feedback">{errors.annee}</div>}
                                </div>
                            )}

                            <label htmlFor="track-tags" className="field-label">{t('musique.form.tags')}</label>
                            <TagMultiSelect
                                id="track-tags"
                                tags={tags}
                                value={value.tags}
                                onChange={(newTags) => {
                                    setDirty(true);
                                    setValue({...value, tags: newTags});
                                }}
                            />

                            <label htmlFor="track-src" className="field-label"
                                   style={{marginTop: 12, display: 'block'}}>{t('musique.form.src')}</label>
                            <div className="file-row">
                                <div className="file-thumb"><IconUpload size={18}/></div>
                                <input
                                    type="file"
                                    className={errors.src ? 'is-invalid' : undefined}
                                    style={{display: 'none'}}
                                    id="track-src"
                                    onChange={handleFile}
                                />
                                <label className="btn btn-sm" htmlFor="track-src"><IconUpload
                                    size={14}/>{getFilename(value, t('musique.form.placeholder'))}</label>
                            </div>
                            {errors.src && <div className="invalid-feedback">{errors.src}</div>}

                            <span className="field-label"
                                  style={{marginTop: 12, display: 'block'}}>{t('musique.form.startOffset')}</span>
                            <DurationInput
                                id="track-start-offset"
                                name="startOffsetMs"
                                label={t('musique.form.startOffset')}
                                invalid={!!errors.startOffsetMs}
                                value={value.startOffsetMs ?? ''}
                                onChange={(ms) => {
                                    setDirty(true);
                                    setValue({...value, startOffsetMs: ms});
                                    if (errors.startOffsetMs) setErrors({...errors, startOffsetMs: undefined});
                                }}
                            />
                            {errors.startOffsetMs && <div className="invalid-feedback">{errors.startOffsetMs}</div>}

                            {hasSource(value) && (
                                <div style={{marginTop: 8}}>
                                    <audio ref={previewRef} controls style={{width: '100%', marginBottom: 8}}/>
                                    <button type="button" className="btn btn-sm"
                                            onClick={testPlayback}>{t('musique.form.test')}</button>
                                </div>
                            )}

                            <div className="form-dialog-actions">
                                <button type="button" className="btn"
                                        onClick={requestClose}>{t('musique.form.cancel')}</button>
                                <button type="submit"
                                        className="btn btn-accent-solid">{t('musique.form.submit')}</button>
                            </div>
                        </form>
                    )}
                </FormDialog>
            )}

            {visibleTags.length > 0 && (
                <div className="tabs" role="group" aria-label="tag-filter">
                    <button type="button" className={`btn btn-sm ${effectiveTag === 'all' ? 'is-active' : ''}`}
                            onClick={() => setActiveTag('all')}>{t('track.tag.all')}</button>
                    {visibleTags.map((tag) => (
                        <button key={tag.id} type="button"
                                className={`btn btn-sm ${effectiveTag === tag.id ? 'is-active' : ''}`}
                                style={{background: `${tag.color}22`, color: tag.color}}
                                onClick={() => setActiveTag(tag.id)}>{tag.name}</button>
                    ))}
                </div>
            )}

            {filtered.length === 0 && <p className="screen-sub">{t(`${i18nKey}.empty`)}</p>}

            <div className="step-list">
                {filtered.map((track) => (
                    <div key={track.id} className="step-row">
                        <span className="dot" style={{background: resolveTag((track.tags ?? [])[0])?.color}}/>
                        <span className="step-name">{trackLabel(displayById.get(track.id) ?? track, t)}</span>
                        {(track.tags ?? []).map((tagId) => {
                            const tag = resolveTag(tagId);
                            return tag ? <span key={tagId} className="pill" style={{
                                background: `${tag.color}22`,
                                color: tag.color
                            }}>{tag.name}</span> : null;
                        })}
                        <button type="button" className="btn btn-sm"
                                onClick={() => edit(track)}>{t('musique.edit')}</button>
                        <button type="button" className="btn btn-sm"
                                onClick={() => remove(track)}>{t('musique.remove')}</button>
                    </div>
                ))}
            </div>
        </div>
    );
}

export default TrackScreen;
