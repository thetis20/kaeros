import {IconEdit, IconPlayerPlay, IconTrash} from '@tabler/icons-react';
import {useTranslation} from 'react-i18next';
import moment from 'moment';

function WorkflowItem({workflow, themeName, onPlay, onEdit, onRemove, checking}) {
    const {t} = useTranslation();

    return <div className="step-row">
        <span className="step-name" style={{flex: 1}}>{workflow.name}</span>
        {themeName && <span className="pill">{themeName}</span>}
        {workflow.updatedAt !== undefined && <span className="step-type-label">{moment(workflow.updatedAt).fromNow()}</span>}
        <button
            type="button"
            className="btn btn-sm btn-accent-solid"
            aria-label={checking ? t('mediaCheck.checking') : t('workflow.play')}
            disabled={checking}
            onClick={() => onPlay(workflow)}>{checking ? t('mediaCheck.checking') : <IconPlayerPlay/>}</button>
        <button
            type="button"
            className="btn btn-sm"
            aria-label={t('workflow.edit')}
            onClick={() => onEdit(workflow)}><IconEdit/></button>
        <button
            type="button"
            className="btn btn-sm"
            aria-label={t('workflow.remove')}
            onClick={() => onRemove(workflow)}><IconTrash/></button>
    </div>
}

export default WorkflowItem;
