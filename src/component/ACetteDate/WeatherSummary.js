import { useTranslation } from 'react-i18next';

function formatTemperature(value) {
    return value === null || value === undefined ? '—' : `${value} °C`;
}

function WeatherSummary({ meteo }) {
    const { t } = useTranslation();
    return (
        <>
            <p style={{fontSize: 12, color: 'var(--text-secondary)', margin: '0 0 4px'}}>{t('regie.aCetteDate.weather.title')}</p>
            {meteo ? (
                <p style={{fontSize: 13, margin: '0 0 12px'}}>
                    {formatTemperature(meteo.tmin)} / {formatTemperature(meteo.tmax)}
                    {typeof meteo.precipitations === 'number' ? ` · ${meteo.precipitations} mm` : ''}
                    {meteo.resume ? ` — ${meteo.resume}` : ''}
                </p>
            ) : (
                <p className="screen-sub" style={{margin: '0 0 12px'}}>{t('regie.aCetteDate.weather.empty')}</p>
            )}
        </>
    );
}

export default WeatherSummary;
