import 'react';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { toFileUrl } from '../../lib/mediaUrl';

function VideoPreviewDialog({ value, onClose }) {
    const { t } = useTranslation();
    const closeRef = useRef(null);

    useEffect(() => {
        closeRef.current?.focus();
    }, []);

    function handleKeyDown(event) {
        event.stopPropagation();
        if (event.key === 'Escape') {
            onClose();
        }
    }

    return (
        <div className="confirm-dialog-overlay" onClick={onClose} onKeyDown={handleKeyDown}>
            <div
                className="confirm-dialog-box"
                role="dialog"
                aria-modal="true"
                style={{maxWidth: 'none'}}
                onClick={(e) => e.stopPropagation()}>
                <h3>{value.name}</h3>

                <div style={{width: 'min(80vw, 142vh)', aspectRatio: '16 / 9', marginBottom: 10}}>
                    <video
                        controls
                        autoPlay
                        src={toFileUrl(value.src)}
                        data-testid="video-preview"
                        style={{width: '100%', height: '100%', background: '#000'}}
                    />
                </div>

                <div className="confirm-dialog-actions">
                    <button type="button" className="btn" ref={closeRef} onClick={onClose}>{t('step.form.close')}</button>
                </div>
            </div>
        </div>
    );
}

export default VideoPreviewDialog;
