import { useTranslation } from 'react-i18next';

function ListToolbar({ query, onQuery, year, onYear, years, total }) {
    const { t } = useTranslation();
    return (
        <div className="card" style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <input
                type="search"
                aria-label={t('adminList.search')}
                placeholder={t('adminList.search')}
                style={{ flex: 1, minWidth: 160 }}
                value={query}
                onChange={(e) => onQuery(e.target.value)}
            />
            <label htmlFor="list-year" className="field-label" style={{ margin: 0 }}>{t('adminList.year')}</label>
            <select id="list-year" value={year ?? ''} onChange={(e) => onYear(e.target.value === '' ? null : Number(e.target.value))}>
                <option value="">{t('adminList.allYears')}</option>
                {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            <span className="screen-sub" style={{ margin: 0 }}>{t('adminList.total', { count: total })}</span>
        </div>
    );
}

export default ListToolbar;
