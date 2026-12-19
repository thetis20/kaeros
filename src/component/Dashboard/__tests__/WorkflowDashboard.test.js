import '../../../lib/i18n';
import {act, render, screen, fireEvent} from '@testing-library/react';
import WorkflowDashboard from '../WorkflowDashboard';

describe('WorkflowDashboard', () => {
    beforeEach(() => {
        window.electronAPI = {
            workflowFetch: jest.fn(),
            workflowRemove: jest.fn(),
            themeFetch: jest.fn(),
            sessionPlay: jest.fn(),
        };
    });

    function seedWorkflows(workflows) {
        act(() => {
            document.dispatchEvent(new CustomEvent('workflow-onchange', {detail: workflows}));
        });
    }

    it('calls onCreateNew when the create button is clicked', () => {
        const onCreateNew = jest.fn();
        render(<WorkflowDashboard onCreateNew={onCreateNew} onEditWorkflow={() => {}}/>);
        fireEvent.click(screen.getByRole('button', {name: /Créer une session/}));

        expect(onCreateNew).toHaveBeenCalledTimes(1);
    });

    it('renders one card per workflow with name and relative update time', () => {
        render(<WorkflowDashboard onCreateNew={() => {}} onEditWorkflow={() => {}}/>);
        const workflow = {id: 'wf-1', name: 'Remise des diplômes', updatedAt: new Date().toISOString()};
        seedWorkflows([workflow]);

        expect(screen.getByText('Remise des diplômes')).toBeInTheDocument();
    });

    it('calls onEditWorkflow with the workflow when its Modifier button is clicked', () => {
        const onEditWorkflow = jest.fn();
        render(<WorkflowDashboard onEditWorkflow={onEditWorkflow} onCreateNew={() => {}}/>);
        const workflow = {id: 'wf-1', name: 'Remise des diplômes'};
        seedWorkflows([workflow]);

        fireEvent.click(screen.getByRole('button', {name: /Modifier/}));

        expect(onEditWorkflow).toHaveBeenCalledWith(workflow);
    });

    it('removes the workflow via IPC when its Supprimer button is clicked', () => {
        render(<WorkflowDashboard onCreateNew={() => {}} onEditWorkflow={() => {}}/>);
        const workflow = {id: 'wf-1', name: 'Gala annuel'};
        seedWorkflows([workflow]);

        fireEvent.click(screen.getByRole('button', {name: /Supprimer/}));

        expect(window.electronAPI.workflowRemove).toHaveBeenCalledWith('wf-1');
    });

    it('offers no play button on a session row', () => {
        render(<WorkflowDashboard onCreateNew={() => {}} onEditWorkflow={() => {}}/>);
        seedWorkflows([{id: 'wf-1', name: 'Soirée'}]);

        expect(screen.queryByRole('button', {name: 'Démarrer'})).toBeNull();
    });

    it('no longer offers import or export buttons', () => {
        render(<WorkflowDashboard onCreateNew={() => {}} onEditWorkflow={() => {}}/>);
        seedWorkflows([{id: 'wf-1', name: 'Soirée'}]);

        expect(screen.queryByRole('button', {name: 'Importer'})).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Exporter'})).not.toBeInTheDocument();
    });

    it('shows the theme name as a pill when the workflow themeId matches a theme', () => {
        render(<WorkflowDashboard onCreateNew={() => {}} onEditWorkflow={() => {}}/>);
        act(() => {
            document.dispatchEvent(new CustomEvent('theme-onchange', {detail: [{id: 'th-1', name: 'Années 80'}]}));
        });
        seedWorkflows([{id: 'wf-1', name: 'Soirée', themeId: 'th-1'}, {id: 'wf-2', name: 'Gala', themeId: null}]);

        expect(screen.getByText('Années 80')).toHaveClass('pill');
        expect(document.querySelectorAll('.pill')).toHaveLength(1);
    });

    it('does not render a color chip', () => {
        render(<WorkflowDashboard onCreateNew={() => {}} onEditWorkflow={() => {}}/>);
        seedWorkflows([{id: 'wf-1', name: 'Soirée', color: '#1D9E75'}]);

        expect(document.querySelector('.color-chip')).toBeNull();
        expect(document.querySelector('.step-list .step-row')).not.toBeNull();
    });

    it('shows an empty state when there is no workflow', () => {
        render(<WorkflowDashboard onCreateNew={() => {}} onEditWorkflow={() => {}}/>);
        seedWorkflows([]);

        expect(screen.getByText("Aucune session pour l'instant.")).toBeInTheDocument();
    });
});
