import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { IconUpload } from '@tabler/icons-react';
import useTracks from '../Hook/useTracks';
import useTags from '../Hook/useTags';
import useMediaPreview from '../Hook/useMediaPreview';
import useNavigationGuard from '../Hook/useNavigationGuard';
import TagMultiSelect from '../Tag/TagMultiSelect';
import DurationInput from '../Form/DurationInput';
import { getFilename, hasSource, resolveAutoFillName } from '../../lib/filename';
import { trackLabel } from '../../lib/trackLabel';

const MUSIC_FIELDS = ['artiste', 'titre', 'annee', 'datePremiereN1', 'semainesN1'];
const EMPTY_FORM = { kind: 'musique', name: '', tags: [], startOffsetMs: 0 };
const isBlank = (v) => v === undefined || v === null || String(v).trim() === '';

function MusiqueScreen({ guardRef }) {
    const { t } = useTranslation();
    const tracks = useTracks();
    const tags = useTags();
    const [activeKind, setActiveKind] = useState('musique');
    const [activeTag, setActiveTag] = useState('all');
    const [value, setValue] = useState(EMPTY_FORM);
    const kind = value.kind ?? 'musique';
    const [errors, setErrors] = useState({});
    const [dirty, setDirty] = useState(false);
    const { mediaRef: previewRef, play } = useMediaPreview();

    function testPlayback() {
        play(value);
    }

    const filtered = tracks.filter((track) => (track.kind ?? 'musique') === activeKind && (activeTag === 'all' || track.tags.includes(activeTag)));

    function changeKind(newKind) {
        setDirty(true);
        setValue({ ...value, kind: newKind });
    }

    function changeField(field, fieldValue) {
        setDirty(true);
        setValue({ ...value, [field]: fieldValue });
        if (errors[field]) setErrors({ ...errors, [field]: undefined });
    }

    function prefillName() {
        if (value.name && value.name.trim()) return;
        if (isBlank(value.artiste) || isBlank(value.titre)) return;
        setValue((current) => (current.name && current.name.trim() ? current : { ...current, name: `${current.artiste.trim()} — ${current.titre.trim()}` }));
    }

    function resolveTag(id) {
        return tags.find((tag) => tag.id === id);
    }

    function handleFile(e) {
        const file = e.target.files[0];
        if (!file) return;
        const name = resolveAutoFillName(value.name, undefined, file.name);
        setDirty(true);
        setValue({ ...value, file, name });
        if (errors.src) setErrors({ ...errors, src: undefined });
    }

    function validate(value) {
        const errors = {};
        if (!value.name || !value.name.trim()) errors.name = t('musique.form.error.name');
        if (!Array.isArray(value.tags) || value.tags.length === 0) errors.tags = t('musique.form.error.tags');
        if (!hasSource(value)) errors.src = t('musique.form.error.src');
        if (value.startOffsetMs !== undefined && value.startOffsetMs !== '' && (!Number.isInteger(Number(value.startOffsetMs)) || Number(value.startOffsetMs) < 0)) {
            errors.startOffsetMs = t('musique.form.error.startOffset');
        }
        if (value.kind !== 'bruitage') {
            if (!isBlank(value.annee) && (!/^\d+$/.test(String(value.annee).trim()) || Number(value.annee) < 1900 || Number(value.annee) > 2100)) {
                errors.annee = t('musique.form.error.annee');
            }
            if (!isBlank(value.semainesN1) && (!/^\d+$/.test(String(value.semainesN1).trim()) || Number(value.semainesN1) < 1)) {
                errors.semainesN1 = t('musique.form.error.semainesN1');
            }
            if (!isBlank(value.datePremiereN1) && !/^\d{4}-\d{2}-\d{2}$/.test(value.datePremiereN1)) {
                errors.datePremiereN1 = t('musique.form.error.datePremiereN1');
            }
        }
        return errors;
    }

    function buildPayload() {
        if (kind === 'bruitage') {
            const payload = { ...value, kind };
            MUSIC_FIELDS.forEach((field) => delete payload[field]);
            return payload;
        }
        const payload = { ...value, kind };
        ['annee', 'semainesN1'].forEach((field) => {
            if (!isBlank(payload[field])) payload[field] = Number(payload[field]);
        });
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
        setValue({ ...EMPTY_FORM, kind: activeKind });
        setDirty(false);
        return true;
    }

    function onSubmit(e) {
        e.preventDefault();
        save();
    }

    useNavigationGuard(guardRef, { isDirty: () => dirty, save });

    function edit(track) {
        setValue({ ...track, kind: track.kind ?? 'musique' });
        setErrors({});
        setDirty(false);
    }

    function remove(track) {
        window.electronAPI.trackRemove(track.id);
    }

    return (
        <div className="content">
            <p className="screen-title">{t('musique.title')}</p>

            <form onSubmit={onSubmit} className="card" style={{ marginBottom: 16 }}>
                <p className="screen-sub" style={{marginBottom: 12}}>{t('musique.form.title')}</p>
                <div role="radiogroup" aria-label={t('musique.form.kind')} style={{ display: 'flex', gap: 16, marginBottom: 10 }}>
                    {['musique', 'bruitage'].map((option) => (
                        <label key={option} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <input type="radio" name="track-kind" value={option} checked={kind === option} onChange={() => changeKind(option)}/>
                            {t(option === 'musique' ? 'musique.form.kindMusique' : 'musique.form.kindBruitage')}
                        </label>
                    ))}
                </div>
                <label htmlFor="track-name" className="field-label">{t('musique.form.name')}</label>
                <input
                    type="text"
                    id="track-name"
                    style={{ width: '100%', marginBottom: 10 }}
                    className={errors.name ? 'is-invalid' : ''}
                    value={value.name}
                    onChange={(e) => {
                        setDirty(true);
                        setValue({ ...value, name: e.target.value });
                        if (errors.name) setErrors({ ...errors, name: undefined });
                    }}
                />
                {errors.name && <div className="invalid-feedback">{errors.name}</div>}

                {kind === 'musique' && (
                    <div>
                        <label htmlFor="track-artiste" className="field-label">{t('musique.form.artiste')}</label>
                        <input type="text" id="track-artiste" style={{ width: '100%', marginBottom: 10 }} value={value.artiste ?? ''} onChange={(e) => changeField('artiste', e.target.value)} onBlur={prefillName}/>
                        <label htmlFor="track-titre" className="field-label">{t('musique.form.titre')}</label>
                        <input type="text" id="track-titre" style={{ width: '100%', marginBottom: 10 }} value={value.titre ?? ''} onChange={(e) => changeField('titre', e.target.value)} onBlur={prefillName}/>
                        <label htmlFor="track-annee" className="field-label">{t('musique.form.annee')}</label>
                        <input type="number" id="track-annee" style={{ width: '100%', marginBottom: 10 }} className={errors.annee ? 'is-invalid' : ''} value={value.annee ?? ''} onChange={(e) => changeField('annee', e.target.value)}/>
                        {errors.annee && <div className="invalid-feedback">{errors.annee}</div>}
                        <label htmlFor="track-date-n1" className="field-label">{t('musique.form.datePremiereN1')}</label>
                        <input type="date" id="track-date-n1" style={{ width: '100%', marginBottom: 10 }} className={errors.datePremiereN1 ? 'is-invalid' : ''} value={value.datePremiereN1 ?? ''} onChange={(e) => changeField('datePremiereN1', e.target.value)}/>
                        {errors.datePremiereN1 && <div className="invalid-feedback">{errors.datePremiereN1}</div>}
                        <label htmlFor="track-semaines-n1" className="field-label">{t('musique.form.semainesN1')}</label>
                        <input type="number" min="1" id="track-semaines-n1" style={{ width: '100%', marginBottom: 10 }} className={errors.semainesN1 ? 'is-invalid' : ''} value={value.semainesN1 ?? ''} onChange={(e) => changeField('semainesN1', e.target.value)}/>
                        {errors.semainesN1 && <div className="invalid-feedback">{errors.semainesN1}</div>}
                    </div>
                )}

                <label htmlFor="track-tags" className="field-label">{t('musique.form.tags')}</label>
                <TagMultiSelect
                    id="track-tags"
                    className={errors.tags ? 'is-invalid' : ''}
                    tags={tags}
                    value={value.tags}
                    onChange={(newTags) => {
                        setDirty(true);
                        setValue({ ...value, tags: newTags });
                        if (errors.tags) setErrors({ ...errors, tags: undefined });
                    }}
                />
                {errors.tags && <div className="invalid-feedback">{errors.tags}</div>}

                <label htmlFor="track-src" className="field-label" style={{marginTop: 12, display: 'block'}}>{t('musique.form.src')}</label>
                <div className="file-row">
                    <div className="file-thumb"><IconUpload size={18}/></div>
                    <input
                        type="file"
                        className={errors.src ? 'is-invalid' : undefined}
                        style={{ display: 'none' }}
                        id="track-src"
                        onChange={handleFile}
                    />
                    <label className="btn btn-sm" htmlFor="track-src"><IconUpload size={14}/>{getFilename(value, t('musique.form.placeholder'))}</label>
                </div>
                {errors.src && <div className="invalid-feedback">{errors.src}</div>}

                <span className="field-label" style={{marginTop: 12, display: 'block'}}>{t('musique.form.startOffset')}</span>
                <DurationInput
                    id="track-start-offset"
                    name="startOffsetMs"
                    label={t('musique.form.startOffset')}
                    invalid={!!errors.startOffsetMs}
                    value={value.startOffsetMs ?? ''}
                    onChange={(ms) => {
                        setDirty(true);
                        setValue({ ...value, startOffsetMs: ms });
                        if (errors.startOffsetMs) setErrors({ ...errors, startOffsetMs: undefined });
                    }}
                />
                {errors.startOffsetMs && <div className="invalid-feedback">{errors.startOffsetMs}</div>}

                {hasSource(value) && (
                    <div style={{ marginTop: 8 }}>
                        <audio ref={previewRef} controls style={{ width: '100%', marginBottom: 8 }}/>
                        <button type="button" className="btn btn-sm" onClick={testPlayback}>{t('musique.form.test')}</button>
                    </div>
                )}

                <button type="submit" className="btn btn-accent-solid" style={{ marginTop: 8 }}>{t('musique.form.submit')}</button>
            </form>

            <div className="tabs" role="group" aria-label="kind-filter">
                <button type="button" className={`btn btn-sm ${activeKind === 'musique' ? 'is-active' : ''}`} onClick={() => setActiveKind('musique')}>{t('musique.tabMusiques')}</button>
                <button type="button" className={`btn btn-sm ${activeKind === 'bruitage' ? 'is-active' : ''}`} onClick={() => setActiveKind('bruitage')}>{t('musique.tabBruitages')}</button>
            </div>

            <div className="tabs" role="group" aria-label="tag-filter">
                <button type="button" className={`btn btn-sm ${activeTag === 'all' ? 'is-active' : ''}`} onClick={() => setActiveTag('all')}>{t('track.tag.all')}</button>
                {tags.map((tag) => (
                    <button key={tag.id} type="button" className={`btn btn-sm ${activeTag === tag.id ? 'is-active' : ''}`} style={{ background: `${tag.color}22`, color: tag.color }} onClick={() => setActiveTag(tag.id)}>{tag.name}</button>
                ))}
            </div>

            {filtered.length === 0 && <p className="screen-sub">{t('musique.empty')}</p>}

            <div className="step-list">
                {filtered.map((track) => (
                    <div key={track.id} className="step-row">
                        <span className="dot" style={{ background: resolveTag(track.tags[0])?.color }}/>
                        <span className="step-name">{trackLabel(track, t)}</span>
                        {track.tags.map((tagId) => {
                            const tag = resolveTag(tagId);
                            return tag ? <span key={tagId} className="pill" style={{ background: `${tag.color}22`, color: tag.color }}>{tag.name}</span> : null;
                        })}
                        <button type="button" className="btn btn-sm" onClick={() => edit(track)}>{t('musique.edit')}</button>
                        <button type="button" className="btn btn-sm" onClick={() => remove(track)}>{t('musique.remove')}</button>
                    </div>
                ))}
            </div>
        </div>
    );
}

export default MusiqueScreen;
