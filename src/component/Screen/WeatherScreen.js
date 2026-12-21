import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import moment from 'moment';
import usePagedList from '../Hook/usePagedList';
import useNavigationGuard from '../Hook/useNavigationGuard';
import Field from '../Form/Field';
import FormDialog from '../Form/FormDialog';
import ListToolbar from '../List/ListToolbar';
import Pager from '../List/Pager';
import useSaveAction from '../List/useSaveAction';
import ConfirmDialog from './ConfirmDialog';

const MIN_DATE = '1965-01-01';
const EMPTY_FORM = { date: '', tmin: '', tmax: '', resume: '', precipitations: '' };
const isBlank = (v) => v === undefined || v === null || String(v).trim() === '';
const isNumber = (v) => !isBlank(v) && Number.isFinite(Number(v));
const formatDate = (date) => moment(date, 'YYYY-MM-DD').format('DD/MM/YYYY');

function toForm(item) {
    return { date: item.date, tmin: item.tmin ?? '', tmax: item.tmax ?? '', resume: item.resume ?? '', precipitations: item.precipitations ?? '' };
}

function WeatherScreen({ guardRef }) {
    const { t } = useTranslation();
    const today = moment().format('YYYY-MM-DD');
    const [form, setForm] = useState(EMPTY_FORM);
    const [open, setOpen] = useState(false);
    const [snapshot, setSnapshot] = useState(JSON.stringify(EMPTY_FORM));
    const [editing, setEditing] = useState(false);
    const [errors, setErrors] = useState({});
    const [saveError, setSaveError] = useState(false);
    const [removeError, setRemoveError] = useState(false);
    const [removing, setRemoving] = useState(null);
    const [query, setQuery] = useState('');
    const [year, setYear] = useState(null);
    const { saving, start } = useSaveAction();

    const list = usePagedList(
        (params) => window.electronAPI.historicalEntriesList({ category: 'meteo', query: params.query, year: params.year, page: params.page }),
        'historical-data-onchange',
        { query, year },
    );

    const dirty = open && JSON.stringify(form) !== snapshot;

    function change(field, value) {
        setForm({ ...form, [field]: value });
        setSaveError(false);
        if (errors[field] || errors.range) setErrors({ ...errors, [field]: undefined, range: undefined });
    }

    function validate() {
        const result = {};
        if (!editing && !(/^\d{4}-\d{2}-\d{2}$/.test(form.date) && form.date >= MIN_DATE && form.date <= today)) result.date = t('weatherScreen.error.date');
        if (!isNumber(form.tmin)) result.tmin = t('weatherScreen.error.tmin');
        if (!isNumber(form.tmax)) result.tmax = t('weatherScreen.error.tmax');
        if (!result.tmin && !result.tmax && Number(form.tmin) > Number(form.tmax)) result.range = t('weatherScreen.error.range');
        if (isBlank(form.resume)) result.resume = t('weatherScreen.error.resume');
        if (!isBlank(form.precipitations) && (!isNumber(form.precipitations) || Number(form.precipitations) < 0)) {
            result.precipitations = t('weatherScreen.error.precipitations');
        }
        return result;
    }

    function save() {
        const result = validate();
        setErrors(result);
        if (Object.keys(result).length) return false;
        setSaveError(false);
        const date = form.date;
        const value = {
            tmin: Number(form.tmin),
            tmax: Number(form.tmax),
            resume: form.resume.trim(),
            precipitations: isBlank(form.precipitations) ? null : Number(form.precipitations),
        };
        const wasEditing = editing;
        return start(
            async () => {
                if (!wasEditing) {
                    const existing = await window.electronAPI.historicalEntriesFetch(date);
                    if (existing?.meteo) {
                        const error = new Error('exists');
                        error.code = 'exists';
                        throw error;
                    }
                }
                await window.electronAPI.historicalEntriesSave({ date, category: 'meteo', value });
            },
            cancel,
            (error) => {
                if (error?.code === 'exists') setErrors({ date: t('weatherScreen.error.exists') });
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
        const next = toForm(item);
        setForm(next);
        setSnapshot(JSON.stringify(next));
        setOpen(true);
        setEditing(true);
        setErrors({});
        setSaveError(false);
    }

    function cancel() {
        setOpen(false);
        setForm(EMPTY_FORM);
        setEditing(false);
        setErrors({});
        setSaveError(false);
    }

    function confirmRemove() {
        const item = removing;
        setRemoving(null);
        setRemoveError(false);
        Promise.resolve(window.electronAPI.historicalEntriesSave({ date: item.date, category: 'meteo', value: null }))
            .then(() => { if (editing && form.date === item.date) cancel(); })
            .catch(() => setRemoveError(true));
    }

    useNavigationGuard(guardRef, { isDirty: () => dirty, save: () => (dirty ? save() : true) });

    return (
        <div className="content">

            <div className="top-bar">
            <p className="screen-title">{t('weatherScreen.title')}</p>
            <button type="button" className="btn btn-outline-secondary" style={{ marginBottom: 16 }} onClick={openAdd}>{t('weatherScreen.formAdd')}</button>
            </div>

            {open && (
                <FormDialog title={editing ? t('weatherScreen.formEdit', { date: formatDate(form.date) }) : t('weatherScreen.formAdd')} dirty={dirty} onSave={save} onClose={cancel}>
                    {({ requestClose }) => (
                        <form noValidate onSubmit={(e) => { e.preventDefault(); save(); }}>
                            <Field id="weather-date" label={t('weatherScreen.date')} type="date" min={MIN_DATE} max={today} disabled={editing} value={form.date} onChange={(v) => change('date', v)} error={errors.date}/>
                            <Field id="weather-tmin" label={t('weatherScreen.field.tmin')} type="number" step="any" value={form.tmin} onChange={(v) => change('tmin', v)} error={errors.tmin}/>
                            <Field id="weather-tmax" label={t('weatherScreen.field.tmax')} type="number" step="any" value={form.tmax} onChange={(v) => change('tmax', v)} error={errors.tmax || errors.range}/>
                            <Field id="weather-resume" label={t('weatherScreen.field.resume')} value={form.resume} onChange={(v) => change('resume', v)} error={errors.resume}/>
                            <Field id="weather-precipitations" label={t('weatherScreen.field.precipitations')} type="number" step="any" value={form.precipitations} onChange={(v) => change('precipitations', v)} error={errors.precipitations}/>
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

            {list.error && <div className="invalid-feedback" role="alert">{t('adminList.loadError')}</div>}
            {removeError && <div className="invalid-feedback" role="alert">{t('adminList.removeError')}</div>}
            {list.loading && list.items.length === 0 && <p className="screen-sub">{t('adminList.loading')}</p>}
            {!list.loading && !list.error && list.items.length === 0 && <p className="screen-sub">{t('adminList.empty')}</p>}

            <div className="step-list">
                {list.items.map((item) => (
                    <div key={item.date} className="step-row">
                        <span className="step-name">
                            <span className="screen-sub">{formatDate(item.date)}</span>{' '}
                            {item.tmin} °C / {item.tmax} °C — {item.resume}
                            {item.precipitations !== null && item.precipitations !== undefined && ` — ${item.precipitations} mm`}
                        </span>
                        <button type="button" className="btn btn-sm" onClick={() => edit(item)}>{t('adminList.edit')}</button>
                        <button type="button" className="btn btn-sm" onClick={() => setRemoving(item)}>{t('adminList.remove')}</button>
                    </div>
                ))}
            </div>

            <Pager page={list.page} pages={list.pages} onChange={list.setPage}/>

            {removing && (
                <ConfirmDialog
                    title={t('adminList.confirmTitle')}
                    message={t('weatherScreen.confirm', { date: formatDate(removing.date) })}
                    confirmLabel={t('adminList.remove')}
                    cancelLabel={t('adminList.cancel')}
                    onConfirm={confirmRemove}
                    onCancel={() => setRemoving(null)}
                />
            )}
        </div>
    );
}

export default WeatherScreen;
