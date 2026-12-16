import { useTranslation } from 'react-i18next';

function Pager({ page, pages, onChange }) {
    const { t } = useTranslation();
    if (pages <= 1) return null;
    return (
        <div className="tabs" style={{ alignItems: 'center', marginTop: 12 }}>
            <button type="button" className="btn btn-sm" aria-label={t('adminList.previousPage')} disabled={page <= 1} onClick={() => onChange(page - 1)}>‹</button>
            <span className="screen-sub" style={{ margin: 0 }}>{t('adminList.page', { page, pages })}</span>
            <button type="button" className="btn btn-sm" aria-label={t('adminList.nextPage')} disabled={page >= pages} onClick={() => onChange(page + 1)}>›</button>
        </div>
    );
}

export default Pager;
