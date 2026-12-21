import {useState} from 'react';
import {useTranslation} from 'react-i18next';
import moment from 'moment';
import usePagedList from '../Hook/usePagedList';
import useNavigationGuard from '../Hook/useNavigationGuard';
import useTracks from '../Hook/useTracks';
import Field from '../Form/Field';
import FormDialog from '../Form/FormDialog';
import TrackSelect from '../Track/TrackSelect';
import ListToolbar from '../List/ListToolbar';
import Pager from '../List/Pager';
import useSaveAction from '../List/useSaveAction';
import ConfirmDialog from './ConfirmDialog';

const MIN_DATE = '1965-01-01';
const EMPTY_FORM = {date: '', semaines: '1', artiste: '', titre: '', trackId: null};
const DAY_FORMAT = 'YYYY-MM-DD';
const addWeeks = (date, weeks) => moment(date, DAY_FORMAT).add(weeks * 7, 'days').format(DAY_FORMAT);
const isBlank = (v) => v === undefined || v === null || String(v).trim() === '';
const formatDate = (date) => moment(date, 'YYYY-MM-DD').format('DD/MM/YYYY');

function RadioScreen({guardRef}) {
    const {t} = useTranslation();
    const today = moment().format('YYYY-MM-DD');
    const [form, setForm] = useState(EMPTY_FORM);
    const [open, setOpen] = useState(false);
    const [snapshot, setSnapshot] = useState(JSON.stringify(EMPTY_FORM));
    const [editing, setEditing] = useState(false);
    const [origin, setOrigin] = useState(null);
    const [errors, setErrors] = useState({});
    const [saveError, setSaveError] = useState(false);
    const [removeError, setRemoveError] = useState(false);
    const [removing, setRemoving] = useState(null);
    const [query, setQuery] = useState('');
    const [year, setYear] = useState(null);
    const tracks = useTracks();
    const linkedIds = new Set(tracks.filter((track) => (track.kind ?? 'musique') === 'musique').map((track) => track.id));
    const {saving, start} = useSaveAction();

    const list = usePagedList(
        (params) => window.electronAPI.historicalEntriesList({
            category: 'hits',
            query: params.query,
            year: params.year,
            page: params.page
        }),
        'historical-data-onchange',
        {query, year},
    );

    const dirty = open && JSON.stringify(form) !== snapshot;

    function change(field, value) {
        setForm({...form, [field]: value});
        setSaveError(false);
        const cleared = {...errors, [field]: undefined};
        if (field === 'date') cleared.semaines = undefined;
        if (errors[field] || (field === 'date' && errors.semaines)) setErrors(cleared);
    }

    function selectTrack(track) {
        setSaveError(false);
        if (!track) {
            setForm({...form, trackId: null});
            return;
        }
        const next = {...form, trackId: track.id};
        const cleared = {...errors};
        if (isBlank(form.artiste) && track.artiste) {
            next.artiste = track.artiste;
            cleared.artiste = undefined;
        }
        if (isBlank(form.titre) && track.titre) {
            next.titre = track.titre;
            cleared.titre = undefined;
        }
        setForm(next);
        setErrors(cleared);
    }

    function validate() {
        const result = {};
        if (!editing && !(/^\d{4}-\d{2}-\d{2}$/.test(form.date) && form.date >= MIN_DATE && form.date <= today)) result.date = t('radioScreen.error.date');
        const weeks = Number(form.semaines);
        if (isBlank(form.semaines) || !Number.isInteger(weeks) || weeks < 1) result.semaines = t('radioScreen.error.semaines');
        else if (editing) {
            if (weeks > origin.semaines && addWeeks(origin.fin, weeks - origin.semaines) > today) result.semaines = t('radioScreen.error.futur');
        } else if (!result.date && addWeeks(form.date, weeks - 1) > today) result.semaines = t('radioScreen.error.futur');
        if (isBlank(form.artiste)) result.artiste = t('radioScreen.error.artiste');
        if (isBlank(form.titre)) result.titre = t('radioScreen.error.titre');
        return result;
    }

    function save() {
        const result = validate();
        setErrors(result);
        if (Object.keys(result).length) return false;
        setSaveError(false);
        const date = form.date;
        const value = {
            artiste: form.artiste.trim(),
            titre: form.titre.trim(),
            semaines: Number(form.semaines),
            trackId: form.trackId
        };
        const wasEditing = editing;
        return start(
            async () => {
                const result = await window.electronAPI.numberOneRunSave({date, editing: wasEditing, value});
                if (result?.conflict) {
                    const error = new Error('conflict');
                    error.code = 'conflict';
                    error.conflict = result.conflict;
                    throw error;
                }
            },
            cancel,
            (error) => {
                if (error?.code === 'conflict') setErrors({
                    semaines: t('radioScreen.error.conflit', {
                        artiste: error.conflict.artiste,
                        titre: error.conflict.titre,
                        date: formatDate(error.conflict.date)
                    })
                });
                else setSaveError(true);
            },
        );
    }

    function openAdd() {
        cancel();
        setSnapshot(JSON.stringify(EMPTY_FORM));
        setOpen(true);
    }

    function edit(item) {
        const next = {
            date: item.date,
            semaines: String(item.semaines),
            artiste: item.artiste ?? '',
            titre: item.titre ?? '',
            trackId: item.trackId ?? null
        };
        setForm(next);
        setSnapshot(JSON.stringify(next));
        setOpen(true);
        setOrigin({fin: item.fin, semaines: item.semaines});
        setEditing(true);
        setErrors({});
        setSaveError(false);
    }

    function cancel() {
        setOpen(false);
        setForm(EMPTY_FORM);
        setEditing(false);
        setOrigin(null);
        setErrors({});
        setSaveError(false);
    }

    function confirmRemove() {
        const item = removing;
        setRemoving(null);
        setRemoveError(false);
        Promise.resolve(window.electronAPI.numberOneRunSave({date: item.date, editing: true, value: null}))
            .then(() => {
                if (editing && form.date === item.date) cancel();
            })
            .catch(() => setRemoveError(true));
    }

    useNavigationGuard(guardRef, {isDirty: () => dirty, save: () => (dirty ? save() : true)});

    return (
        <div className="content">

            <div className="top-bar">
                <p className="screen-title">{t('radioScreen.title')}</p>
                <button type="button" className="btn btn-outline-secondary" style={{marginBottom: 16}}
                        onClick={openAdd}>{t('radioScreen.formAdd')}</button>
            </div>

            {open && (
                <FormDialog
                    title={editing ? t('radioScreen.formEdit', {date: formatDate(form.date)}) : t('radioScreen.formAdd')}
                    dirty={dirty} onSave={save} onClose={cancel}>
                    {({requestClose}) => (
                        <form noValidate onSubmit={(e) => {
                            e.preventDefault();
                            save();
                        }}>
                            <Field id="radio-date" label={t('radioScreen.date')} type="date" min={MIN_DATE} max={today}
                                   disabled={editing} value={form.date} onChange={(v) => change('date', v)}
                                   error={errors.date}/>
                            <Field id="radio-semaines" label={t('radioScreen.semaines')} type="number" min={1} step={1}
                                   value={form.semaines} onChange={(v) => change('semaines', v)}
                                   error={errors.semaines}/>
                            <div style={{marginBottom: 10}}>
                                <label htmlFor="radio-track"
                                       className="field-label">{t('radioScreen.field.track')}</label>
                                <TrackSelect id="radio-track" tracks={tracks} value={form.trackId}
                                             onChange={selectTrack}/>
                            </div>
                            <Field id="radio-artiste" label={t('radioScreen.field.artiste')} value={form.artiste}
                                   onChange={(v) => change('artiste', v)} error={errors.artiste}/>
                            <Field id="radio-titre" label={t('radioScreen.field.titre')} value={form.titre}
                                   onChange={(v) => change('titre', v)} error={errors.titre}/>
                            {saveError &&
                                <div className="invalid-feedback" role="alert">{t('adminList.saveError')}</div>}
                            <div className="form-dialog-actions">
                                <button type="button" className="btn"
                                        onClick={requestClose}>{t('adminList.cancel')}</button>
                                <button type="submit" className="btn btn-accent-solid"
                                        disabled={saving}>{t(editing ? 'adminList.save' : 'adminList.add')}</button>
                            </div>
                        </form>
                    )}
                </FormDialog>
            )}

            <ListToolbar query={query} onQuery={setQuery} year={year} onYear={setYear} years={list.years}
                         total={list.total}/>

            {list.error && <div className="invalid-feedback" role="alert">{t('adminList.loadError')}</div>}
            {removeError && <div className="invalid-feedback" role="alert">{t('adminList.removeError')}</div>}
            {list.loading && list.items.length === 0 && <p className="screen-sub">{t('adminList.loading')}</p>}
            {!list.loading && !list.error && list.items.length === 0 &&
                <p className="screen-sub">{t('adminList.empty')}</p>}

            <div className="step-list">
                {list.items.map((item) => (
                    <div key={item.date} className="step-row">
                        <span className="step-name">{item.artiste} — {item.titre}</span>
                        {linkedIds.has(item.trackId) && <span className="pill">{t('radioScreen.linked')}</span>}
                        <span className="pill">{t('radioScreen.week', {
                            date: formatDate(item.date),
                            count: item.semaines
                        })}</span>
                        <button type="button" className="btn btn-sm"
                                onClick={() => edit(item)}>{t('adminList.edit')}</button>
                        <button type="button" className="btn btn-sm"
                                onClick={() => setRemoving(item)}>{t('adminList.remove')}</button>
                    </div>
                ))}
            </div>

            <Pager page={list.page} pages={list.pages} onChange={list.setPage}/>

            {removing && (
                <ConfirmDialog
                    title={t('adminList.confirmTitle')}
                    message={t('radioScreen.confirm', {date: formatDate(removing.date), count: removing.semaines})}
                    confirmLabel={t('adminList.remove')}
                    cancelLabel={t('adminList.cancel')}
                    onConfirm={confirmRemove}
                    onCancel={() => setRemoving(null)}
                />
            )}
        </div>
    );
}

export default RadioScreen;
