import {useEffect, useId, useRef, useState} from 'react';
import UnsavedChangesDialog from '../Screen/UnsavedChangesDialog';

const FOCUSABLE = 'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled])';

function FormDialog({title, dirty, onSave, onClose, children}) {
    const titleId = useId();
    const bodyRef = useRef(null);
    const [askingDiscard, setAskingDiscard] = useState(false);

    useEffect(() => {
        bodyRef.current?.querySelector(FOCUSABLE)?.focus();
    }, []);

    function requestClose() {
        if (dirty) setAskingDiscard(true);
        else onClose();
    }

    // the screen closes the dialog itself once its save succeeds (saves can be async)
    function saveFromPrompt() {
        setAskingDiscard(false);
        onSave();
    }

    function handleKeyDown(event) {
        event.stopPropagation();
        if (event.key === 'Escape') requestClose();
    }

    return (
        <div className="confirm-dialog-overlay" onClick={requestClose} onKeyDown={handleKeyDown}>
            <div className="form-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId} onClick={(e) => e.stopPropagation()}>
                <div className="form-dialog-header">
                    <h3 id={titleId}>{title}</h3>
                </div>
                <div className="form-dialog-body" ref={bodyRef}>
                    {typeof children === 'function' ? children({requestClose}) : children}
                </div>
            </div>
            {askingDiscard && (
                <div onClick={(e) => e.stopPropagation()}>
                    <UnsavedChangesDialog
                        onSave={saveFromPrompt}
                        onDiscard={() => { setAskingDiscard(false); onClose(); }}
                        onCancel={() => setAskingDiscard(false)}
                    />
                </div>
            )}
        </div>
    );
}

export default FormDialog;
