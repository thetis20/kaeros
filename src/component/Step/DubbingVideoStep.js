import { Fragment, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next';
import { IconSettings } from '@tabler/icons-react';
import { hasSource, resolveAutoFillName } from '../../lib/filename';
import { probeDurationMs } from '../../lib/mediaProbe';
import { segmentsDurationMs, segmentErrors, formatRoundedDuration } from '../../lib/duration';
import DubbingCutDialog from './DubbingCutDialog';
import ImagePreviewDialog from './ImagePreviewDialog';
import VideoPreviewDialog from './VideoPreviewDialog';

export function validate(value, t) {
    const errors = {};
    if (!hasSource(value)) errors.file = t('step.form.error.file');
    if (!value.time || !value.time.trim()) errors.time = t('step.form.error.time');
    const segments = Array.isArray(value.segments) ? value.segments : [];
    // A legacy step converted by the main process may end at "end of file" (null end); it still plays uncut.
    const invalid = segments.length === 0 || segments.some((s) => {
        const legacyOpenEnd = !value.file && !value.cutSrc && (s.endOffsetMs === null || s.endOffsetMs === undefined || s.endOffsetMs === '');
        const errs = segmentErrors(legacyOpenEnd ? {...s, endOffsetMs: Number.MAX_SAFE_INTEGER} : s);
        return Object.keys(errs).length > 0;
    });
    if (invalid) {
        errors.segments = t('step.form.error.segments');
    } else if (value.file && !value.cutSrc) {
        errors.cut = t('step.form.error.cut');
    }
    return errors;
}

function DubbingVideoStep({ value, setValue, errors = {}, setErrors = () => {}, theme = null }) {
    const { t } = useTranslation();
    const [cutOpen, setCutOpen] = useState(false);
    const [revealPreview, setRevealPreview] = useState(false);
    const [previewOpen, setPreviewOpen] = useState(false);
    const hasReveal = hasSource({file: value.revealFile, src: value.revealSrc});
    const [mediaDurationMs, setMediaDurationMs] = useState(null);
    const segments = Array.isArray(value.segments) ? value.segments : [];
    const segmentsKey = segments.map(s => `${s.startOffsetMs}-${s.endOffsetMs}`).join(',');
    // An existing step keeps its saved time until the user changes the source or the offsets.
    const autoTimeArmed = useRef(!value.time);

    useEffect(() => {
        setMediaDurationMs(null);
        if (!hasSource(value)) return;
        let cancelled = false;
        probeDurationMs(value).then((ms) => {
            if (!cancelled) setMediaDurationMs(ms);
        });
        return () => { cancelled = true; };
    }, [value.file, value.src]);

    useEffect(() => {
        if (mediaDurationMs === null) return;
        if (!autoTimeArmed.current) {
            autoTimeArmed.current = true;
            return;
        }
        const time = formatRoundedDuration(segmentsDurationMs(segments, mediaDurationMs));
        if (time && time !== value.time) {
            setValue({...value, time});
            if (errors.time) setErrors({...errors, time: undefined});
        }
    }, [mediaDurationMs, segmentsKey]);

    function handleFile(e) {
        const file = e.target.files[0];
        e.target.value = '';
        if (!file) return;
        const defaultName = t(`sessionCreation.newStepName.${value.type}`);
        const name = resolveAutoFillName(value.name, defaultName, file.name);
        setValue({
            ...value,
            file,
            name,
            segments: [],
            cutSrc: null
        })
        setErrors({...errors, file: undefined, segments: undefined, cut: undefined})
        setCutOpen(true);
    }

    function handleCutValidate({segments: nextSegments, cutSrc}) {
        const totalMs = segmentsDurationMs(nextSegments);
        setValue({
            ...value,
            file: undefined,
            src: cutSrc,
            cutSrc,
            segments: [{startOffsetMs: 0, endOffsetMs: totalMs, fadeInMs: 0, fadeOutMs: 0}]
        });
        setErrors({...errors, segments: undefined, cut: undefined});
        setCutOpen(false);
    }

    function handleChange(e) {
        const name = e.target.getAttribute('name');
        setValue({
            ...value,
            [name]: e.target.value
        })
        if (errors[name]) setErrors({...errors, [name]: undefined})
    }

    return <Fragment>
        <label htmlFor={`step-file-${value.id}`} className="field-label">{t('step.form.video.label')}</label>
        <div className="file-row">
            <input
                type="file"
                accept="video/*"
                style={{display: 'none'}}
                className={errors.file ? 'is-invalid' : undefined}
                id={`step-file-${value.id}`}
                onChange={handleFile}
            />
            <label className="btn btn-sm" htmlFor={`step-file-${value.id}`}>{hasSource(value) ? t('step.form.video.replace') : t('step.form.video.choose')}</label>
            {value.src && !value.file && <button
                type="button"
                className="btn btn-sm"
                onClick={() => setPreviewOpen(true)}
            >{t('step.form.video.preview')}</button>}
            {value.file && !value.cutSrc && <button
                type="button"
                className="btn btn-icon"
                aria-label={t('step.form.cut.configure')}
                onClick={() => setCutOpen(true)}
            ><IconSettings/></button>}
        </div>
        {errors.file && <div className="invalid-feedback">{errors.file}</div>}
        {errors.segments && <div className="invalid-feedback">{errors.segments}</div>}
        {errors.cut && <div className="invalid-feedback">{errors.cut}</div>}

        <label htmlFor={`step-time-${value.id}`} className="field-label">{t('step.form.time')}</label>
        <input
            type="text"
            id={`step-time-${value.id}`}
            style={{width: 120, marginBottom: 10}}
            className={errors.time ? 'is-invalid' : ''}
            value={value.time ?? ''}
            name='time'
            onChange={handleChange}
        />
        {errors.time && <div className="invalid-feedback">{errors.time}</div>}

        <label htmlFor={`step-description-${value.id}`} className="field-label">{t('step.form.description')}</label>
        <textarea
            id={`step-description-${value.id}`}
            style={{width: '100%'}}
            value={value.description ?? ''}
            name='description'
            onChange={handleChange}
        />

        <label htmlFor={`step-reveal-file-${value.id}`} className="field-label">{t('step.form.reveal.label')}</label>
        <div className="file-row">
            <input
                type="file"
                accept="image/*"
                style={{display: 'none'}}
                id={`step-reveal-file-${value.id}`}
                onChange={e => {
                    const file = e.target.files[0];
                    e.target.value = '';
                    if (file) setValue({...value, revealFile: file});
                }}
            />
            <label className="btn btn-sm" htmlFor={`step-reveal-file-${value.id}`}>{hasReveal ? t('step.form.reveal.replace') : t('step.form.reveal.choose')}</label>
            {hasReveal && <button
                type="button"
                className="btn btn-sm"
                onClick={() => setValue({...value, revealFile: undefined, revealSrc: null})}
            >{t('step.form.reveal.remove')}</button>}
        </div>
        {hasReveal && <Fragment>
            <label htmlFor={`step-reveal-scale-${value.id}`} className="field-label">{t('step.form.scale.label')}</label>
            <div className="file-row">
                <input
                    type="range"
                    id={`step-reveal-scale-${value.id}`}
                    min="0"
                    max="100"
                    step="1"
                    value={value.revealScale ?? 80}
                    onChange={e => setValue({...value, revealScale: Number(e.target.value)})}
                />
                <span>{t('step.form.scale.value', {percent: value.revealScale ?? 80})}</span>
                <button type="button" className="btn btn-sm" onClick={() => setRevealPreview(true)}>{t('step.form.test')}</button>
            </div>
        </Fragment>}
        {revealPreview && <ImagePreviewDialog
            value={{...value, file: value.revealFile, src: value.revealSrc, scale: value.revealScale ?? 80, background: true}}
            theme={theme}
            onChange={revealScale => setValue({...value, revealScale})}
            onClose={() => setRevealPreview(false)}
        />}

        {previewOpen && <VideoPreviewDialog value={value} onClose={() => setPreviewOpen(false)}/>}

        {cutOpen && (
            <DubbingCutDialog
                value={value}
                onValidate={handleCutValidate}
                onClose={() => setCutOpen(false)}
            />
        )}
    </Fragment>
}

export default DubbingVideoStep;
