import '../../../lib/i18n';
import {render, screen, fireEvent, waitFor} from '@testing-library/react';
import ExportDialog from '../ExportDialog';

const FULL = {
    meteo: true, hits: true, evenementsDates: 40, musiques: 12, bruitages: 0, themes: 3,
    sessions: [{id: 's1', name: 'Gala'}, {id: 's2', name: 'Bal'}],
};

describe('ExportDialog', () => {
    let onClose;
    let onExported;

    beforeEach(() => {
        onClose = jest.fn();
        onExported = jest.fn();
        window.electronAPI = {
            dataExportOptions: jest.fn().mockResolvedValue(FULL),
            dataExport: jest.fn(),
        };
    });

    async function open(options) {
        if (options) window.electronAPI.dataExportOptions.mockResolvedValue(options);
        render(<ExportDialog onClose={onClose} onExported={onExported}/>);
        await screen.findByRole('checkbox', {name: /Météo/});
    }

    const exportButton = () => screen.getByRole('button', {name: 'Exporter'});

    it('loads the options and shows counts', async () => {
        await open();
        expect(window.electronAPI.dataExportOptions).toHaveBeenCalledTimes(1);
        expect(screen.getByRole('checkbox', {name: /Musiques \(12\)/})).toBeEnabled();
        expect(screen.getByRole('checkbox', {name: /Bruitages \(0\)/})).toBeDisabled();
        expect(screen.getByRole('checkbox', {name: /Thèmes \(3\)/})).toBeEnabled();
    });

    it('shows the dated events count, right after Hits, and disables it when there is none', async () => {
        await open();
        const labels = screen.getAllByRole('checkbox').map((box) => box.closest('label').textContent);
        const hits = labels.findIndex((label) => /^Hits/.test(label));
        expect(labels[hits + 1]).toMatch(/^Événements \(40\)/);
        expect(screen.getByRole('checkbox', {name: /Événements \(40\)/})).toBeEnabled();
        expect(screen.getAllByRole('checkbox', {name: /Événements/})).toHaveLength(1);
    });

    it('disables dated events when there is none', async () => {
        await open({...FULL, evenementsDates: 0});
        expect(screen.getByRole('checkbox', {name: /Événements \(0\)/})).toBeDisabled();
    });

    it('sends the dated events key when checked', async () => {
        window.electronAPI.dataExport.mockResolvedValue({ok: true, path: '/tmp/x.zip', missingTracks: 0});
        await open();
        fireEvent.click(screen.getByRole('checkbox', {name: /Événements/}));
        fireEvent.click(exportButton());
        await waitFor(() => expect(window.electronAPI.dataExport).toHaveBeenCalledWith({items: ['evenementsDates'], sessionIds: []}));
    });

    it('disables themes when there is none', async () => {
        await open({...FULL, themes: 0});
        expect(screen.getByRole('checkbox', {name: /Thèmes \(0\)/})).toBeDisabled();
    });

    it('sends themes when checked', async () => {
        window.electronAPI.dataExport.mockResolvedValue({ok: true, path: '/tmp/x.zip', missingTracks: 0});
        await open();
        fireEvent.click(screen.getByRole('checkbox', {name: /Thèmes/}));
        fireEvent.click(exportButton());
        await waitFor(() => expect(window.electronAPI.dataExport).toHaveBeenCalledWith({items: ['themes'], sessionIds: []}));
    });

    it('disables unavailable items', async () => {
        await open({...FULL, hits: false});
        expect(screen.getByRole('checkbox', {name: /Hits/})).toBeDisabled();
        expect(screen.getByRole('checkbox', {name: /Météo/})).toBeEnabled();
    });

    it('disables sessions when there is none', async () => {
        await open({...FULL, sessions: []});
        expect(screen.getByRole('checkbox', {name: /^Sessions/})).toBeDisabled();
    });

    it('keeps Exporter disabled until something is selected', async () => {
        await open();
        expect(exportButton()).toBeDisabled();
        fireEvent.click(screen.getByRole('checkbox', {name: /Météo/}));
        expect(exportButton()).toBeEnabled();
    });

    it('sends the selected items with no session', async () => {
        window.electronAPI.dataExport.mockResolvedValue({ok: true, path: '/tmp/x.zip', missingTracks: 0});
        await open();
        fireEvent.click(screen.getByRole('checkbox', {name: /Hits/}));
        fireEvent.click(screen.getByRole('checkbox', {name: /Météo/}));
        fireEvent.click(exportButton());

        await waitFor(() => expect(onExported).toHaveBeenCalledWith({ok: true, path: '/tmp/x.zip', missingTracks: 0}));
        expect(window.electronAPI.dataExport).toHaveBeenCalledWith({items: ['meteo', 'hits'], sessionIds: []});
    });

    it('lists sessions, all selected by default, and sends the chosen ones', async () => {
        window.electronAPI.dataExport.mockResolvedValue({ok: true, path: '/tmp/x.zip', missingTracks: 0});
        await open();
        fireEvent.click(screen.getByRole('checkbox', {name: /^Sessions/}));
        expect(screen.getByRole('checkbox', {name: 'Gala'})).toBeChecked();
        expect(screen.getByRole('checkbox', {name: 'Bal'})).toBeChecked();

        fireEvent.click(screen.getByRole('checkbox', {name: 'Bal'}));
        fireEvent.click(exportButton());

        await waitFor(() => expect(window.electronAPI.dataExport).toHaveBeenCalledWith({items: [], sessionIds: ['s1']}));
    });

    it('keeps Exporter disabled when Sessions is checked with none chosen', async () => {
        await open();
        fireEvent.click(screen.getByRole('checkbox', {name: /Météo/}));
        fireEvent.click(screen.getByRole('checkbox', {name: /^Sessions/}));
        expect(exportButton()).toBeEnabled();

        fireEvent.click(screen.getByRole('button', {name: 'Aucune'}));
        expect(exportButton()).toBeDisabled();

        fireEvent.click(screen.getByRole('button', {name: 'Toutes'}));
        expect(exportButton()).toBeEnabled();
    });

    it('stays open and silent when the save dialog is canceled', async () => {
        window.electronAPI.dataExport.mockResolvedValue({ok: false, canceled: true});
        await open();
        fireEvent.click(screen.getByRole('checkbox', {name: /Météo/}));
        fireEvent.click(exportButton());

        await waitFor(() => expect(window.electronAPI.dataExport).toHaveBeenCalled());
        await waitFor(() => expect(exportButton()).toBeEnabled());
        expect(onExported).not.toHaveBeenCalled();
        expect(onClose).not.toHaveBeenCalled();
        expect(screen.queryByRole('alert')).toBeNull();
    });

    it('shows the media error dialog when issues are returned', async () => {
        window.electronAPI.dataExport.mockResolvedValue({
            ok: false,
            issues: [{id: 'e1', kind: 'step', name: 'Etape 1', src: '/a.mp4', code: 'missing'}],
        });
        await open();
        fireEvent.click(screen.getByRole('checkbox', {name: /Météo/}));
        fireEvent.click(exportButton());

        expect(await screen.findByText(/Etape 1/)).toBeTruthy();
        expect(onExported).not.toHaveBeenCalled();
    });

    it.each([
        ['empty', 'Rien à exporter avec cette sélection.'],
        ['write', "L'écriture du fichier a échoué."],
        ['other', "L'export a échoué."],
    ])('shows an inline alert for the %s error', async (error, text) => {
        window.electronAPI.dataExport.mockResolvedValue({ok: false, error});
        await open();
        fireEvent.click(screen.getByRole('checkbox', {name: /Météo/}));
        fireEvent.click(exportButton());

        expect(await screen.findByRole('alert')).toHaveTextContent(text);
    });

    it('shows the generic error when the export rejects', async () => {
        window.electronAPI.dataExport.mockRejectedValue(new Error('boom'));
        await open();
        fireEvent.click(screen.getByRole('checkbox', {name: /Météo/}));
        fireEvent.click(exportButton());

        expect(await screen.findByRole('alert')).toHaveTextContent("L'export a échoué.");
    });

    it('closes on Annuler and on Escape', async () => {
        await open();
        fireEvent.click(screen.getByRole('button', {name: 'Annuler'}));
        expect(onClose).toHaveBeenCalledTimes(1);

        fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Escape'});
        expect(onClose).toHaveBeenCalledTimes(2);
    });
});
