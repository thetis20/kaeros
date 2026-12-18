import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import moment from 'moment';
import usePagedList from '../Hook/usePagedList';
import useNavigationGuard from '../Hook/useNavigationGuard';
import Field from '../Form/Field';
import FormDialog from '../Form/FormDialog';
import ListToolbar from '../List/ListToolbar';
import Pager from '../List/Pager';
import useSaveAction from '../List/useSaveAction';
import TagMultiSelect from '../Tag/TagMultiSelect';
import ConfirmDialog from './ConfirmDialog';
import { DEFAULT_EVENT_TAGS, eventTagColor, toTagOptions } from '../../lib/eventTags';

const EMPTY_FORM = { id: null, score: undefined, titre: '', description: '', debut: '', heureDebut: '', fin: '', heureFin: '', afficherDu: '', afficherAu: '', tags: [] };
const PAIR = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 };
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const isBlank = (v) => v === undefined || v === null || String(v).trim() === '';

function formatDate(date, time) {
    const text = moment(date, 'YYYY-MM-DD').format('DD/MM/YYYY');
    return time ? `${text} ${time}` : text;
}

function formatPeriod(event) {
    const start = formatDate(event.debut, event.heureDebut);
    if (!event.fin) return start;
    return `${start} → ${formatDate(event.fin, event.heureFin)}`;
}

function mergeTagNames(...lists) {
    const seen = new Map();
    lists.flat().forEach((name) => {
        const key = String(name).trim().toLowerCase();
        if (key && !seen.has(key)) seen.set(key, String(name).trim());
    });
    return [...seen.values()];
}

function toForm(event, canonical) {
    return {
        id: event.id,
        score: event.score,
        titre: event.titre ?? '',
        description: event.description ?? '',
        debut: event.debut ?? '',
        heureDebut: event.heureDebut ?? '',
        fin: event.fin ?? '',
        heureFin: event.heureFin ?? '',
        afficherDu: event.afficherDu ?? '',
        afficherAu: event.afficherAu ?? '',
        tags: (event.tags ?? []).map((name) => canonical(name)),
    };
}

function toPayload(form) {
    const payload = {
        titre: form.titre.trim(),
        description: form.description.trim(),
        debut: form.debut,
        heureDebut: form.heureDebut || null,
        fin: form.fin || null,
        heureFin: form.heureFin || null,
        afficherDu: form.afficherDu || null,
        afficherAu: form.afficherAu || null,
        tags: form.tags,
    };
    if (form.id) payload.id = form.id;
    if (form.score !== undefined) payload.score = form.score;
    return payload;
}

function EventScreen({ guardRef }) {
    const { t } = useTranslation();
    const [form, setForm] = useState(EMPTY_FORM);
    const [open, setOpen] = useState(false);
    const [snapshot, setSnapshot] = useState(JSON.stringify(EMPTY_FORM));
    const [errors, setErrors] = useState({});
    const [saveError, setSaveError] = useState(false);
    const [removeError, setRemoveError] = useState(false);
    const [removing, setRemoving] = useState(null);
    const [extraTags, setExtraTags] = useState([]);
    const [query, setQuery] = useState('');
    const [year, setYear] = useState(null);
    const [tag, setTag] = useState(null);
    const { saving, start } = useSaveAction();

    const list = usePagedList(
        (params) => window.electronAPI.datedEventsList(params),
        'dated-events-onchange',
        { query, year, tag },
    );

    const tagNames = useMemo(
        () => mergeTagNames(DEFAULT_EVENT_TAGS, list.tags, extraTags, form.tags),
        [list.tags, extraTags, form.tags],
    );
    const tagOptions = useMemo(() => toTagOptions(tagNames), [tagNames]);
    const canonical = (name) => tagNames.find((n) => n.toLowerCase() === String(name).trim().toLowerCase()) ?? name;

    const editing = form.id !== null;
    const dirty = open && JSON.stringify(form) !== snapshot;

    function change(field, value) {
        setForm({ ...form, [field]: value });
        setSaveError(false);
        if (errors[field]) setErrors({ ...errors, [field]: undefined });
    }

    function validate() {
        const result = {};
        if (isBlank(form.titre)) result.titre = t('eventScreen.error.titre');
        if (!DATE_PATTERN.test(form.debut) || !moment(form.debut, 'YYYY-MM-DD', true).isValid()) result.debut = t('eventScreen.error.debut');
        if (form.heureDebut && !TIME_PATTERN.test(form.heureDebut)) result.heureDebut = t('eventScreen.error.heure');
        if (form.heureFin && !TIME_PATTERN.test(form.heureFin)) result.heureFin = t('eventScreen.error.heure');
        if (form.heureFin && !form.fin && !result.heureFin) result.heureFin = t('eventScreen.error.heureFin');
        if (form.fin && !result.debut && form.fin < form.debut) result.fin = t('eventScreen.error.fin');
        if (!result.debut) {
            if (form.afficherDu && form.afficherDu > form.debut) result.afficherDu = t('eventScreen.error.afficherDu');
            const end = form.fin && !result.fin ? form.fin : form.debut;
            if (form.afficherAu && form.afficherAu < end) result.afficherAu = t('eventScreen.error.afficherAu');
        }
        return result;
    }

    function save() {
        const result = validate();
        setErrors(result);
        if (Object.keys(result).length) return false;
        setSaveError(false);
        const payload = toPayload(form);
        return start(
            () => window.electronAPI.datedEventSave(payload),
            cancel,
            () => setSaveError(true),
        );
    }

    function openAdd() {
        cancel();
        setSnapshot(JSON.stringify(EMPTY_FORM));
        setOpen(true);
    }

    function edit(event) {
        const next = toForm(event, canonical);
        setForm(next);
        setSnapshot(JSON.stringify(next));
        setOpen(true);
        setErrors({});
        setSaveError(false);
    }

    function cancel() {
        setOpen(false);
        setForm(EMPTY_FORM);
        setErrors({});
        setSaveError(false);
    }

    function confirmRemove() {
        const event = removing;
        setRemoving(null);
        setRemoveError(false);
        Promise.resolve(window.electronAPI.datedEventRemove(event.id))
            .then(() => { if (form.id === event.id) cancel(); })
            .catch(() => setRemoveError(true));
    }

    function createTag(name) {
        const known = canonical(name);
        if (known === name && !tagNames.includes(name)) setExtraTags([...extraTags, name]);
        if (!form.tags.some((n) => n.toLowerCase() === known.toLowerCase())) change('tags', [...form.tags, known]);
    }

    useNavigationGuard(guardRef, { isDirty: () => dirty, save: () => (dirty ? save() : true) });

    return (
        <div className="content">

            <div className="top-bar">
            <p className="screen-title">{t('eventScreen.title')}</p>
            <button type="button" className="btn btn-outline-secondary" style={{ marginBottom: 16 }} onClick={openAdd}>{t('eventScreen.formAdd')}</button>
            </div>

            {open && (
                <FormDialog title={t(editing ? 'eventScreen.formEdit' : 'eventScreen.formAdd')} dirty={dirty} onSave={save} onClose={cancel}>
                    {({ requestClose }) => (
                        <form onSubmit={(e) => { e.preventDefault(); save(); }}>
                            <Field id="event-titre" label={t('eventScreen.field.titre')} value={form.titre} onChange={(v) => change('titre', v)} error={errors.titre}/>
                            <Field id="event-description" label={t('eventScreen.field.description')} value={form.description} onChange={(v) => change('description', v)} error={errors.description}/>
                            <div style={PAIR}>
                                <Field id="event-debut" label={t('eventScreen.field.debut')} type="date" value={form.debut} onChange={(v) => change('debut', v)} error={errors.debut}/>
                                <Field id="event-heure-debut" label={t('eventScreen.field.heureDebut')} type="time" value={form.heureDebut} onChange={(v) => change('heureDebut', v)} error={errors.heureDebut}/>
                            </div>
                            <div style={PAIR}>
                                <Field id="event-fin" label={t('eventScreen.field.fin')} type="date" value={form.fin} onChange={(v) => change('fin', v)} error={errors.fin}/>
                                <Field id="event-heure-fin" label={t('eventScreen.field.heureFin')} type="time" value={form.heureFin} onChange={(v) => change('heureFin', v)} error={errors.heureFin}/>
                            </div>
                            <div style={PAIR}>
                                <Field id="event-afficher-du" label={t('eventScreen.field.afficherDu')} type="date" value={form.afficherDu} onChange={(v) => change('afficherDu', v)} error={errors.afficherDu}/>
                                <Field id="event-afficher-au" label={t('eventScreen.field.afficherAu')} type="date" value={form.afficherAu} onChange={(v) => change('afficherAu', v)} error={errors.afficherAu}/>
                            </div>
                            <p className="screen-sub" style={{ marginTop: -4 }}>{t('eventScreen.windowHint')}</p>
                            <label htmlFor="event-tags" className="field-label">{t('eventScreen.field.tags')}</label>
                            <TagMultiSelect
                                id="event-tags"
                                tags={tagOptions}
                                value={form.tags}
                                onChange={(tags) => change('tags', tags)}
                                onCreate={createTag}
                            />
                            {saveError && <div className="invalid-feedback" role="alert">{t('adminList.saveError')}</div>}
                            <div className="form-dialog-actions">
                                <button type="button" className="btn" onClick={requestClose}>{t('adminList.cancel')}</button>
                                <button type="submit" className="btn btn-accent-solid" disabled={saving}>{t(editing ? 'adminList.save' : 'adminList.add')}</button>
                            </div>
                        </form>
                    )}
                </FormDialog>
            )}

            <ListToolbar query={query} onQuery={setQuery} year={year} onYear={setYear} years={list.years} total={list.total}/>

            {list.tags.length > 0 && (
                <div className="tabs" role="group" aria-label={t('eventScreen.tag')}>
                    <button type="button" className={`btn btn-sm ${tag === null ? 'is-active' : ''}`} onClick={() => setTag(null)}>{t('eventScreen.allTags')}</button>
                    {list.tags.map((name) => (
                        <button key={name} type="button" className={`btn btn-sm ${tag === name ? 'is-active' : ''}`} style={{ background: `${eventTagColor(name)}22`, color: eventTagColor(name) }} onClick={() => setTag(name)}>{name}</button>
                    ))}
                </div>
            )}

            {list.error && <div className="invalid-feedback" role="alert">{t('adminList.loadError')}</div>}
            {removeError && <div className="invalid-feedback" role="alert">{t('adminList.removeError')}</div>}
            {list.loading && list.items.length === 0 && <p className="screen-sub">{t('adminList.loading')}</p>}
            {!list.loading && !list.error && list.items.length === 0 && <p className="screen-sub">{t('adminList.empty')}</p>}

            <div className="step-list">
                {list.items.map((event) => (
                    <div key={event.id} className="step-row">
                        <span className="step-name">
                            <span className="screen-sub">{formatPeriod(event)}</span>{' '}
                            {event.titre}
                            {event.description && <span className="screen-sub"> — {event.description}</span>}
                        </span>
                        {(event.tags ?? []).map((name) => (
                            <span key={name} className="pill" style={{ background: `${eventTagColor(name)}22`, color: eventTagColor(name) }}>{name}</span>
                        ))}
                        <button type="button" className="btn btn-sm" onClick={() => edit(event)}>{t('adminList.edit')}</button>
                        <button type="button" className="btn btn-sm" onClick={() => setRemoving(event)}>{t('adminList.remove')}</button>
                    </div>
                ))}
            </div>

            <Pager page={list.page} pages={list.pages} onChange={list.setPage}/>

            {removing && (
                <ConfirmDialog
                    title={t('adminList.confirmTitle')}
                    message={t('eventScreen.confirm')}
                    confirmLabel={t('adminList.remove')}
                    cancelLabel={t('adminList.cancel')}
                    onConfirm={confirmRemove}
                    onCancel={() => setRemoving(null)}
                />
            )}
        </div>
    );
}

export default EventScreen;
