import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import moment from 'moment';
import usePagedList from '../Hook/usePagedList';
import useNavigationGuard from '../Hook/useNavigationGuard';
import Field from '../Form/Field';
import ListToolbar from '../List/ListToolbar';
import Pager from '../List/Pager';
import useSaveAction from '../List/useSaveAction';
import ConfirmDialog from './ConfirmDialog';

const MIN_DATE = '1965-01-01';
const EMPTY_FORM = { date: '', artiste: '', titre: '' };
const isBlank = (v) => v === undefined || v === null || String(v).trim() === '';
const formatDate = (date) => moment(date, 'YYYY-MM-DD').format('DD/MM/YYYY');

function RadioScreen({ guardRef }) {
    const { t } = useTranslation();
    const today = moment().format('YYYY-MM-DD');
    const [form, setForm] = useState(EMPTY_FORM);
    const [editing, setEditing] = useState(false);
    const [errors, setErrors] = useState({});
    const [saveError, setSaveError] = useState(false);
    const [removeError, setRemoveError] = useState(false);
    const [removing, setRemoving] = useState(null);
    const [query, setQuery] = useState('');
    const [year, setYear] = useState(null);
    const formRef = useRef(null);
    const { saving, start } = useSaveAction();

    const list = usePagedList(
        (params) => window.electronAPI.historicalEntriesList({ category: 'hits', query: params.query, year: params.year, page: params.page }),
        'historical-data-onchange',
        { query, year },
    );

    const dirty = editing || JSON.stringify(form) !== JSON.stringify(EMPTY_FORM);

    function change(field, value) {
        setForm({ ...form, [field]: value });
        setSaveError(false);
        if (errors[field]) setErrors({ ...errors, [field]: undefined });
    }

    function validate() {
        const result = {};
        if (!editing && !(/^\d{4}-\d{2}-\d{2}$/.test(form.date) && form.date >= MIN_DATE && form.date <= today)) result.date = t('radioScreen.error.date');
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
        const value = { artiste: form.artiste.trim(), titre: form.titre.trim() };
        const wasEditing = editing;
        return start(
            async () => {
                if (!wasEditing) {
                    const existing = await window.electronAPI.historicalEntriesFetch(date);
                    if (existing?.hit?.date === date) {
                        const error = new Error('exists');
                        error.code = 'exists';
                        throw error;
                    }
                }
                await window.electronAPI.historicalEntriesSave({ date, category: 'hits', value });
            },
            () => { setForm(EMPTY_FORM); setEditing(false); setErrors({}); },
            (error) => {
                if (error?.code === 'exists') setErrors({ date: t('radioScreen.error.exists') });
                else setSaveError(true);
            },
        );
    }

    function edit(item) {
        setForm({ date: item.date, artiste: item.artiste ?? '', titre: item.titre ?? '' });
        setEditing(true);
        setErrors({});
        setSaveError(false);
        formRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    }

    function cancel() {
        setForm(EMPTY_FORM);
        setEditing(false);
        setErrors({});
        setSaveError(false);
    }

    function confirmRemove() {
        const item = removing;
        setRemoving(null);
        setRemoveError(false);
        Promise.resolve(window.electronAPI.historicalEntriesSave({ date: item.date, category: 'hits', value: null }))
            .then(() => { if (editing && form.date === item.date) cancel(); })
            .catch(() => setRemoveError(true));
    }

    useNavigationGuard(guardRef, { isDirty: () => dirty, save: () => (dirty ? save() : true) });

    return (
        <div className="content">
            <p className="screen-title">{t('radioScreen.title')}</p>

            <form ref={formRef} className="card" style={{ marginBottom: 16 }} onSubmit={(e) => { e.preventDefault(); save(); }}>
                <p className="screen-sub" style={{ marginBottom: 12 }}>{editing ? t('radioScreen.formEdit', { date: formatDate(form.date) }) : t('radioScreen.formAdd')}</p>
                <Field id="radio-date" label={t('radioScreen.date')} type="date" min={MIN_DATE} max={today} disabled={editing} value={form.date} onChange={(v) => change('date', v)} error={errors.date}/>
                <Field id="radio-artiste" label={t('radioScreen.field.artiste')} value={form.artiste} onChange={(v) => change('artiste', v)} error={errors.artiste}/>
                <Field id="radio-titre" label={t('radioScreen.field.titre')} value={form.titre} onChange={(v) => change('titre', v)} error={errors.titre}/>
                {saveError && <div className="invalid-feedback" role="alert">{t('adminList.saveError')}</div>}
                <button type="submit" className="btn btn-accent-solid" disabled={saving}>{t(editing ? 'adminList.save' : 'adminList.add')}</button>
                {editing && <button type="button" className="btn btn-sm" style={{ marginLeft: 8 }} onClick={cancel}>{t('adminList.cancel')}</button>}
            </form>

            <ListToolbar query={query} onQuery={setQuery} year={year} onYear={setYear} years={list.years} total={list.total}/>

            {list.error && <div className="invalid-feedback" role="alert">{t('adminList.loadError')}</div>}
            {removeError && <div className="invalid-feedback" role="alert">{t('adminList.removeError')}</div>}
            {list.loading && list.items.length === 0 && <p className="screen-sub">{t('adminList.loading')}</p>}
            {!list.loading && !list.error && list.items.length === 0 && <p className="screen-sub">{t('adminList.empty')}</p>}

            <div className="step-list">
                {list.items.map((item) => (
                    <div key={item.date} className="step-row">
                        <span className="step-name">{item.artiste} — {item.titre}</span>
                        <span className="pill">{t('radioScreen.week', { date: formatDate(item.date) })}</span>
                        <button type="button" className="btn btn-sm" onClick={() => edit(item)}>{t('adminList.edit')}</button>
                        <button type="button" className="btn btn-sm" onClick={() => setRemoving(item)}>{t('adminList.remove')}</button>
                    </div>
                ))}
            </div>

            <Pager page={list.page} pages={list.pages} onChange={list.setPage}/>

            {removing && (
                <ConfirmDialog
                    title={t('adminList.confirmTitle')}
                    message={t('radioScreen.confirm', { date: formatDate(removing.date) })}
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
