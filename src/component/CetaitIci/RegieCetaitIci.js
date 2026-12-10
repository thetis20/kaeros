import { useTranslation } from 'react-i18next';
import moment from 'moment';
import 'moment/locale/fr';
import { MIN_DATE } from '../Hook/useHistoricalDay';

function todayLocal() {
    return moment().format('YYYY-MM-DD');
}

function formatTemperature(value) {
    return value === null || value === undefined ? '—' : `${value} °C`;
}

function year(value) {
    return value ? String(value).slice(0, 4) : '—';
}

function RegieCetaitIci({ date, onDateChange, data, loading, error, status }) {
    const { t } = useTranslation();

    function dayTitle(offset) {
        if (offset === 0) return t('regie.cetaitIci.sameDay');
        if (offset === 1) return t('regie.cetaitIci.dayBefore');
        return t('regie.cetaitIci.daysBefore', { count: offset });
    }

    const notImported = Boolean(status) && !status.imported;
    const manifest = status?.imported ? status.manifest : null;

    return (
        <div>
            {manifest && (
                <p style={{fontSize: 11, color: 'var(--text-muted)', margin: '0 0 8px'}}>
                    {t('regie.cetaitIci.coverage', {
                        debut: year(manifest.meteo?.debut),
                        fin: year(manifest.meteo?.fin),
                        evtDebut: year(manifest.evenements?.debut),
                        evtFin: year(manifest.evenements?.fin),
                    })}
                </p>
            )}
            <label style={{display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, fontSize: 13}}>
                <span>{t('regie.cetaitIci.date')}</span>
                <input
                    type="date"
                    value={date}
                    min={MIN_DATE}
                    max={todayLocal()}
                    onChange={(event) => onDateChange(event.target.value)}
                />
            </label>
            {notImported && <p className="screen-sub" style={{margin: 0}}>{t('regie.cetaitIci.notImported')}</p>}
            {!notImported && loading && <p className="screen-sub" style={{margin: 0}}>{t('regie.cetaitIci.loading')}</p>}
            {!notImported && error && <p className="screen-sub" role="alert" style={{margin: 0}}>{t('regie.cetaitIci.error')}</p>}
            {!notImported && !loading && !error && data && (
                <div>
                    <p style={{fontSize: 12, color: 'var(--text-secondary)', margin: '0 0 4px'}}>{t('regie.cetaitIci.weather')}</p>
                    {data.meteo ? (
                        <p style={{fontSize: 13, margin: '0 0 12px'}}>
                            {formatTemperature(data.meteo.tmin)} / {formatTemperature(data.meteo.tmax)}
                            {data.meteo.resume ? ` — ${data.meteo.resume}` : ''}
                        </p>
                    ) : (
                        <p className="screen-sub" style={{margin: '0 0 12px'}}>{t('regie.cetaitIci.noWeather')}</p>
                    )}
                    <p style={{fontSize: 12, color: 'var(--text-secondary)', margin: '0 0 4px'}}>{t('regie.cetaitIci.events')}</p>
                    {data.jours.map((jour) => (
                        <div key={jour.date} style={{marginBottom: 10}}>
                            <p style={{fontSize: 13, fontWeight: 500, margin: '0 0 4px'}}>
                                {dayTitle(jour.offset)} — {moment(jour.date).locale('fr').format('dddd D MMMM YYYY')}
                            </p>
                            {jour.evenements.length === 0 ? (
                                <p className="screen-sub" style={{margin: 0}}>{t('regie.cetaitIci.noEvents')}</p>
                            ) : (
                                <div className="step-list">
                                    {jour.evenements.map((evenement, index) => (
                                        <div key={index} className="step-row">
                                            <span className="step-name">{evenement.texte}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

export default RegieCetaitIci;
