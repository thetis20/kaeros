import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import moment from 'moment';
import useHistoricalEntries from '../Hook/useHistoricalEntries';
import useNavigationGuard from '../Hook/useNavigationGuard';
import ConfirmDialog from './ConfirmDialog';

const MIN_DATE = '1965-01-01';
const NO_ITEMS = [];
const isBlank = (v) => v === undefined || v === null || String(v).trim() === '';
const isNumber = (v) => !isBlank(v) && Number.isFinite(Number(v));

function formatWeek(key) {
    return moment(key, 'YYYY-MM-DD').format('DD/MM/YYYY');
}

function Field({ id, label, type = 'text', value, onChange, error, step }) {
    return (
        <div style={{ marginBottom: 10 }}>
            <label htmlFor={id} className="field-label">{label}</label>
            <input type={type} step={step} id={id} style={{ width: '100%' }} className={error ? 'is-invalid' : ''} value={value} onChange={(e) => onChange(e.target.value)}/>
            {error && <div className="invalid-feedback">{error}</div>}
        </div>
    );
}

function MeteoSection({ meteo, persist, track }) {
    const { t } = useTranslation();
    const fromMeteo = (m) => ({ tmin: m?.tmin ?? '', tmax: m?.tmax ?? '', resume: m?.resume ?? '', precipitations: m?.precipitations ?? '' });
    const [form, setForm] = useState(fromMeteo(meteo));
    const [errors, setErrors] = useState({});
    const [saveError, setSaveError] = useState(false);
    const [dirty, setDirty] = useState(false);
    const [confirming, setConfirming] = useState(false);

    useEffect(() => {
        setForm(fromMeteo(meteo));
        setErrors({});
        setDirty(false);
    }, [meteo]);

    function change(field, value) {
        setForm({ ...form, [field]: value });
        setDirty(true);
        if (errors[field] || errors.range) setErrors({ ...errors, [field]: undefined, range: undefined });
    }

    function validate() {
        const result = {};
        if (!isNumber(form.tmin)) result.tmin = t('cetaitIciScreen.error.tmin');
        if (!isNumber(form.tmax)) result.tmax = t('cetaitIciScreen.error.tmax');
        if (!result.tmin && !result.tmax && Number(form.tmin) > Number(form.tmax)) result.range = t('cetaitIciScreen.error.range');
        if (isBlank(form.resume)) result.resume = t('cetaitIciScreen.error.resume');
        if (!isBlank(form.precipitations) && (!isNumber(form.precipitations) || Number(form.precipitations) < 0)) {
            result.precipitations = t('cetaitIciScreen.error.precipitations');
        }
        return result;
    }

    function save() {
        const result = validate();
        setErrors(result);
        if (Object.keys(result).length) return false;
        setSaveError(false);
        persist(
            { tmin: Number(form.tmin), tmax: Number(form.tmax), resume: form.resume.trim(), precipitations: isBlank(form.precipitations) ? null : Number(form.precipitations) },
            () => setSaveError(true),
        );
        setDirty(false);
        return true;
    }

    function remove() {
        setConfirming(false);
        setSaveError(false);
        persist(null, () => setSaveError(true));
    }

    track({ dirty, save });

    return (
        <form className="card" style={{ marginBottom: 16 }} onSubmit={(e) => { e.preventDefault(); save(); }}>
            <p className="screen-sub" style={{ marginBottom: 12 }}>{t('cetaitIciScreen.meteo.title')}</p>
            <Field id="meteo-tmin" label={t('cetaitIciScreen.meteo.tmin')} type="number" step="any" value={form.tmin} onChange={(v) => change('tmin', v)} error={errors.tmin}/>
            <Field id="meteo-tmax" label={t('cetaitIciScreen.meteo.tmax')} type="number" step="any" value={form.tmax} onChange={(v) => change('tmax', v)} error={errors.tmax || errors.range}/>
            <Field id="meteo-resume" label={t('cetaitIciScreen.meteo.resume')} value={form.resume} onChange={(v) => change('resume', v)} error={errors.resume}/>
            <Field id="meteo-precipitations" label={t('cetaitIciScreen.meteo.precipitations')} type="number" step="any" value={form.precipitations} onChange={(v) => change('precipitations', v)} error={errors.precipitations}/>
            {saveError && <div className="invalid-feedback" role="alert">{t('cetaitIciScreen.saveError')}</div>}
            <button type="submit" className="btn btn-accent-solid">{t('cetaitIciScreen.save')}</button>
            {meteo && <button type="button" className="btn btn-sm" style={{ marginLeft: 8 }} onClick={() => setConfirming(true)}>{t('cetaitIciScreen.remove')}</button>}
            {confirming && (
                <ConfirmDialog
                    title={t('cetaitIciScreen.confirm.title')}
                    message={t('cetaitIciScreen.confirm.meteo')}
                    confirmLabel={t('cetaitIciScreen.remove')}
                    cancelLabel={t('cetaitIciScreen.cancel')}
                    onConfirm={remove}
                    onCancel={() => setConfirming(false)}
                />
            )}
        </form>
    );
}

function ListSection({ kind, items, fields, toForm, fromForm, persist, track }) {
    const { t } = useTranslation();
    const emptyForm = Object.fromEntries(fields.map((f) => [f.name, '']));
    const [draft, setDraft] = useState(emptyForm);
    const [editing, setEditing] = useState(null);
    const [editForm, setEditForm] = useState(emptyForm);
    const [errors, setErrors] = useState({});
    const [saveError, setSaveError] = useState(false);
    const [removing, setRemoving] = useState(null);

    useEffect(() => {
        setDraft(emptyForm);
        setEditing(null);
        setErrors({});
    }, [items]);

    function validate(form) {
        const result = {};
        fields.forEach((f) => {
            if (f.required && isBlank(form[f.name])) result[f.name] = t(`cetaitIciScreen.error.${f.name}`);
        });
        return result;
    }

    function submitList(list) {
        setSaveError(false);
        persist(list, () => setSaveError(true));
    }

    function add() {
        const result = validate(draft);
        setErrors(result);
        if (Object.keys(result).length) return false;
        submitList([...items, fromForm(draft)]);
        setDraft(emptyForm);
        return true;
    }

    function saveEdit() {
        const result = validate(editForm);
        setErrors(result);
        if (Object.keys(result).length) return false;
        submitList(items.map((item, index) => (index === editing ? fromForm(editForm, item) : item)));
        setEditing(null);
        return true;
    }

    function confirmRemove() {
        const index = removing;
        setRemoving(null);
        submitList(items.filter((_, i) => i !== index));
    }

    function startEdit(index) {
        setEditing(index);
        setEditForm(toForm(items[index]));
        setErrors({});
    }

    const draftDirty = fields.some((f) => !isBlank(draft[f.name]));
    const dirty = editing !== null || draftDirty;
    track({
        dirty,
        save: () => (editing !== null ? saveEdit() : (draftDirty ? add() : true)),
    });

    function renderForm(form, setForm, onSubmit, submitLabel, onCancel) {
        return (
            <form onSubmit={(e) => { e.preventDefault(); onSubmit(); }} style={{ marginBottom: 10 }}>
                {fields.map((f) => (
                    <Field
                        key={f.name}
                        id={`${kind}-${editing !== null && form === editForm ? 'edit' : 'add'}-${f.name}`}
                        label={t(`cetaitIciScreen.${kind}.${f.name}`)}
                        value={form[f.name]}
                        onChange={(v) => { setForm({ ...form, [f.name]: v }); if (errors[f.name]) setErrors({ ...errors, [f.name]: undefined }); }}
                        error={errors[f.name]}
                    />
                ))}
                <button type="submit" className="btn btn-accent-solid">{submitLabel}</button>
                {onCancel && <button type="button" className="btn btn-sm" style={{ marginLeft: 8 }} onClick={onCancel}>{t('cetaitIciScreen.cancel')}</button>}
            </form>
        );
    }

    return (
        <div className="card" style={{ marginBottom: 16 }}>
            <p className="screen-sub" style={{ marginBottom: 12 }}>{t(`cetaitIciScreen.${kind}.title`)}</p>
            {items.length === 0 && <p className="screen-sub">{t(`cetaitIciScreen.${kind}.empty`)}</p>}
            <div className="step-list">
                {items.map((item, index) => (editing === index ? (
                    <div key={index}>{renderForm(editForm, setEditForm, saveEdit, t('cetaitIciScreen.save'), () => setEditing(null))}</div>
                ) : (
                    <div key={index} className="step-row">
                        <span className="step-name">{fields.map((f) => toForm(item)[f.name]).filter((v) => !isBlank(v)).join(' — ')}</span>
                        <button type="button" className="btn btn-sm" onClick={() => startEdit(index)}>{t('cetaitIciScreen.edit')}</button>
                        <button type="button" className="btn btn-sm" onClick={() => setRemoving(index)}>{t('cetaitIciScreen.remove')}</button>
                    </div>
                )))}
            </div>
            {editing === null && renderForm(draft, setDraft, add, t('cetaitIciScreen.add'))}
            {saveError && <div className="invalid-feedback" role="alert">{t('cetaitIciScreen.saveError')}</div>}
            {removing !== null && (
                <ConfirmDialog
                    title={t('cetaitIciScreen.confirm.title')}
                    message={t(kind === 'films' ? 'cetaitIciScreen.confirm.film' : 'cetaitIciScreen.confirm.evenement')}
                    confirmLabel={t('cetaitIciScreen.remove')}
                    cancelLabel={t('cetaitIciScreen.cancel')}
                    onConfirm={confirmRemove}
                    onCancel={() => setRemoving(null)}
                />
            )}
        </div>
    );
}

function HitSection({ hit, date, persist, track }) {
    const { t } = useTranslation();
    const [mode, setMode] = useState('view');
    const [form, setForm] = useState({ artiste: '', titre: '' });
    const [errors, setErrors] = useState({});
    const [saveError, setSaveError] = useState(false);
    const [confirming, setConfirming] = useState(false);
    const startsToday = hit && hit.date === date;

    useEffect(() => {
        setMode('view');
        setErrors({});
    }, [hit, date]);

    function open(newMode) {
        setForm(newMode === 'edit' ? { artiste: hit.artiste, titre: hit.titre } : { artiste: '', titre: '' });
        setErrors({});
        setMode(newMode);
    }

    function save() {
        const result = {};
        if (isBlank(form.artiste)) result.artiste = t('cetaitIciScreen.error.artiste');
        if (isBlank(form.titre)) result.titre = t('cetaitIciScreen.error.titre');
        setErrors(result);
        if (Object.keys(result).length) return false;
        setSaveError(false);
        persist(mode === 'edit' ? hit.date : date, { artiste: form.artiste.trim(), titre: form.titre.trim() }, () => setSaveError(true));
        setMode('view');
        return true;
    }

    function remove() {
        setConfirming(false);
        setSaveError(false);
        persist(hit.date, null, () => setSaveError(true));
    }

    track({ dirty: mode !== 'view', save: () => (mode === 'view' ? true : save()) });

    return (
        <div className="card" style={{ marginBottom: 16 }}>
            <p className="screen-sub" style={{ marginBottom: 12 }}>{t('cetaitIciScreen.hit.title')}</p>
            {hit ? (
                <div className="step-row">
                    <span className="step-name">{hit.artiste} — {hit.titre}</span>
                    <span className="pill">{t('cetaitIciScreen.hit.semaine', { date: formatWeek(hit.date) })}</span>
                    {startsToday && mode === 'view' && (
                        <>
                            <button type="button" className="btn btn-sm" onClick={() => open('edit')}>{t('cetaitIciScreen.edit')}</button>
                            <button type="button" className="btn btn-sm" onClick={() => setConfirming(true)}>{t('cetaitIciScreen.remove')}</button>
                        </>
                    )}
                </div>
            ) : (
                <p className="screen-sub">{t('cetaitIciScreen.hit.empty')}</p>
            )}
            {!startsToday && mode === 'view' && (
                <button type="button" className="btn btn-sm" style={{ marginTop: 8 }} onClick={() => open('new')}>{t('cetaitIciScreen.hit.newWeek')}</button>
            )}
            {mode !== 'view' && (
                <form onSubmit={(e) => { e.preventDefault(); save(); }} style={{ marginTop: 10 }}>
                    <Field id="hit-artiste" label={t('cetaitIciScreen.hit.artiste')} value={form.artiste} onChange={(v) => { setForm({ ...form, artiste: v }); setErrors({ ...errors, artiste: undefined }); }} error={errors.artiste}/>
                    <Field id="hit-titre" label={t('cetaitIciScreen.hit.titre')} value={form.titre} onChange={(v) => { setForm({ ...form, titre: v }); setErrors({ ...errors, titre: undefined }); }} error={errors.titre}/>
                    <button type="submit" className="btn btn-accent-solid">{t('cetaitIciScreen.save')}</button>
                    <button type="button" className="btn btn-sm" style={{ marginLeft: 8 }} onClick={() => setMode('view')}>{t('cetaitIciScreen.cancel')}</button>
                </form>
            )}
            {saveError && <div className="invalid-feedback" role="alert">{t('cetaitIciScreen.saveError')}</div>}
            {confirming && (
                <ConfirmDialog
                    title={t('cetaitIciScreen.confirm.title')}
                    message={t('cetaitIciScreen.confirm.hit')}
                    confirmLabel={t('cetaitIciScreen.remove')}
                    cancelLabel={t('cetaitIciScreen.cancel')}
                    onConfirm={remove}
                    onCancel={() => setConfirming(false)}
                />
            )}
        </div>
    );
}

const EVENT_FIELDS = [
    { name: 'texte', required: true },
];
const FILM_FIELDS = [
    { name: 'titre', required: true },
    { name: 'realisateurs' },
];

function CetaitIciScreen({ guardRef }) {
    const { t } = useTranslation();
    const today = moment().format('YYYY-MM-DD');
    const [date, setDate] = useState(today);
    const { data } = useHistoricalEntries(date);
    const sections = useRef({});
    const valid = /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= MIN_DATE && date <= today;
    const ready = valid && data && data.date === date;

    const track = (key) => (state) => { sections.current[key] = state; };

    function send(category, key, value, onError) {
        Promise.resolve(window.electronAPI.historicalEntriesSave({ date: key, category, value })).catch(onError);
    }

    function shift(days) {
        setDate(moment(date, 'YYYY-MM-DD').add(days, 'days').format('YYYY-MM-DD'));
    }

    useNavigationGuard(guardRef, {
        isDirty: () => Object.values(sections.current).some((s) => s.dirty),
        save: () => Object.values(sections.current).filter((s) => s.dirty).every((s) => s.save()),
    });

    return (
        <div className="content">
            <p className="screen-title">{t('cetaitIciScreen.title')}</p>

            <div className="card" style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
                <button type="button" className="btn btn-sm" aria-label={t('cetaitIciScreen.previousDay')} disabled={!valid || date <= MIN_DATE} onClick={() => shift(-1)}>‹</button>
                <label htmlFor="cetait-ici-date" className="field-label" style={{ margin: 0 }}>{t('cetaitIciScreen.date')}</label>
                <input type="date" id="cetait-ici-date" min={MIN_DATE} max={today} value={date} onChange={(e) => setDate(e.target.value)}/>
                <button type="button" className="btn btn-sm" aria-label={t('cetaitIciScreen.nextDay')} disabled={!valid || date >= today} onClick={() => shift(1)}>›</button>
            </div>

            {!ready && valid && <p className="screen-sub">{t('cetaitIciScreen.loading')}</p>}

            {ready && (
                <>
                    <MeteoSection
                        meteo={data.meteo}
                        track={track('meteo')}
                        persist={(value, onError) => send('meteo', date, value, onError)}
                    />
                    <ListSection
                        kind="evenements"
                        items={data.evenements ?? NO_ITEMS}
                        fields={EVENT_FIELDS}
                        toForm={(e) => ({ texte: e.texte })}
                        fromForm={(f, item) => ({ score: item?.score ?? 0, texte: f.texte.trim() })}
                        track={track('evenements')}
                        persist={(list, onError) => send('evenements', date, list, onError)}
                    />
                    <ListSection
                        kind="films"
                        items={data.films ?? NO_ITEMS}
                        fields={FILM_FIELDS}
                        toForm={(f) => ({ titre: f.titre, realisateurs: f.realisateurs ?? '' })}
                        fromForm={(f, item) => ({ score: item?.score ?? 0, titre: f.titre.trim(), realisateurs: f.realisateurs.trim() })}
                        track={track('films')}
                        persist={(list, onError) => send('films', date, list, onError)}
                    />
                    <HitSection
                        hit={data.hit}
                        date={date}
                        track={track('hit')}
                        persist={(key, value, onError) => send('hits', key, value, onError)}
                    />
                </>
            )}
        </div>
    );
}

export default CetaitIciScreen;
