import { useTranslation } from 'react-i18next';
import useWorkflows from '../Hook/useWorkflows.js';
import useThemes from '../Hook/useThemes.js';
import WorkflowItem from '../Workflow/WorkflowItem.js';

function WorkflowDashboard({ onCreateNew, onEditWorkflow }) {
  const { t } = useTranslation();
  const workflows = useWorkflows()
  const themes = useThemes()

  function edit(workflow) {
    onEditWorkflow(workflow)
  }

  function remove(workflow) {
    window.electronAPI.workflowRemove(workflow.id)
  }

  return (
    <div className="content">
      <div className="top-bar">
        <p className="screen-title">{t('workflow.name')}</p>
        <button type="button" className="btn btn-outline-secondary" onClick={onCreateNew}>{t('workflow.create')}</button>
      </div>
      {workflows.length === 0 ? (
        <p className="screen-sub">{t('workflow.empty')}</p>
      ) : (
        <div className="step-list">
          {workflows.map((workflow) => (
            <WorkflowItem key={workflow.id} workflow={workflow}
                          themeName={themes.find(theme => theme.id === workflow.themeId)?.name}
                          onEdit={edit} onRemove={remove}/>
          ))}
        </div>
      )}
    </div>
  );
}

export default WorkflowDashboard;
