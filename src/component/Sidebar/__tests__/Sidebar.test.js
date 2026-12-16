import '../../../lib/i18n';
import {render, screen, fireEvent, waitFor} from '@testing-library/react';
import Sidebar from '../Sidebar';

describe('Sidebar', () => {
    beforeEach(() => {
        window.electronAPI = {
            appUninstall: jest.fn().mockResolvedValue({ok: true, mode: 'mac-trash'}),
            dataImport: jest.fn(),
            dataExport: jest.fn(),
            dataExportOptions: jest.fn().mockResolvedValue({
                meteo: true, hits: false, musiques: 0, bruitages: 0, sessions: [],
            }),
        };
    });

    it('highlights the active screen and calls onNavigate when clicking another item', () => {
        const onNavigate = jest.fn();
        render(<Sidebar screen="regie" onNavigate={onNavigate} sessionRunning={false} musicPlaying={false}/>);

        expect(screen.getByRole('button', {name: /Régie/})).toHaveClass('active');
        expect(screen.getByRole('button', {name: /Musique/})).not.toHaveClass('active');

        fireEvent.click(screen.getByRole('button', {name: /Musique/}));
        expect(onNavigate).toHaveBeenCalledWith('musique');

        fireEvent.click(screen.getByRole('button', {name: /Bruitages/}));
        expect(onNavigate).toHaveBeenCalledWith('bruitages');

        fireEvent.click(screen.getByRole('button', {name: /Sessions/}));
        expect(onNavigate).toHaveBeenCalledWith('sessions');

        expect(screen.queryByRole('button', {name: /C'était ici/})).toBeNull();

        [['Événements', 'evenements'], ['Météo', 'meteo'], ['Radio', 'radio']].forEach(([name, target]) => {
            fireEvent.click(screen.getByRole('button', {name}));
            expect(onNavigate).toHaveBeenLastCalledWith(target);
        });

        fireEvent.click(screen.getByRole('button', {name: /Thèmes/}));
        expect(onNavigate).toHaveBeenCalledWith('themes');
    });

    it('highlights Bruitages only on its own screen and lists it right under Musique', () => {
        render(<Sidebar screen="bruitages" onNavigate={() => {}} sessionRunning={false} musicPlaying={false}/>);

        const bruitages = screen.getByRole('button', {name: /Bruitages/});
        expect(bruitages).toHaveClass('active');
        expect(screen.getByRole('button', {name: /Musique/})).not.toHaveClass('active');
        expect(screen.getByRole('button', {name: /Musique/}).nextElementSibling).toBe(bruitages);
    });

    it('shows the session pastille only when a session is running', () => {
        const {rerender} = render(<Sidebar screen="regie" onNavigate={() => {}} sessionRunning={false} musicPlaying={false}/>);
        expect(screen.queryByTitle('Session en cours')).toBeNull();

        rerender(<Sidebar screen="regie" onNavigate={() => {}} sessionRunning={true} musicPlaying={false}/>);
        expect(screen.getByTitle('Session en cours')).toBeTruthy();
    });

    it('shows the music pastille only when music is playing', () => {
        const {rerender} = render(<Sidebar screen="regie" onNavigate={() => {}} sessionRunning={false} musicPlaying={false}/>);
        expect(screen.queryByTitle('Musique en cours')).toBeNull();

        rerender(<Sidebar screen="regie" onNavigate={() => {}} sessionRunning={false} musicPlaying={true}/>);
        expect(screen.getByTitle('Musique en cours')).toBeTruthy();
    });

    it('renders without throwing and highlights nothing for a genuinely unrecognized screen value', () => {
        render(<Sidebar screen="unknown" onNavigate={() => {}} sessionRunning={false} musicPlaying={false}/>);
        expect(screen.getByRole('button', {name: /Régie/})).not.toHaveClass('active');
        expect(screen.getByRole('button', {name: /Musique/})).not.toHaveClass('active');
        expect(screen.getByRole('button', {name: /Sessions/})).not.toHaveClass('active');
    });

    it('treats "creation" as a Sessions sub-view for active-state highlighting', () => {
        render(<Sidebar screen="creation" onNavigate={() => {}} sessionRunning={false} musicPlaying={false}/>);
        expect(screen.getByRole('button', {name: /Sessions/})).toHaveClass('active');
        expect(screen.getByRole('button', {name: /Régie/})).not.toHaveClass('active');
        expect(screen.getByRole('button', {name: /Musique/})).not.toHaveClass('active');
    });

    describe('uninstall', () => {
        function renderSidebar() {
            render(<Sidebar screen="regie" onNavigate={() => {}} sessionRunning={false} musicPlaying={false}/>);
        }

        function clickUninstall() {
            fireEvent.click(screen.getByRole('button', {name: /Réglages/}));
            fireEvent.click(screen.getByRole('menuitem', {name: 'Désinstaller…'}));
        }

        it('keeps the uninstall item reachable in the menu without calling the API', () => {
            renderSidebar();
            fireEvent.click(screen.getByRole('button', {name: /Réglages/}));
            expect(screen.getByRole('menuitem', {name: 'Désinstaller…'})).toBeTruthy();
            expect(window.electronAPI.appUninstall).not.toHaveBeenCalled();
        });

        it('calls appUninstall directly on click, without an in-app dialog', async () => {
            renderSidebar();
            clickUninstall();

            expect(screen.queryByRole('dialog')).toBeNull();
            await waitFor(() => expect(window.electronAPI.appUninstall).toHaveBeenCalledTimes(1));
        });

        it('shows the error when the uninstall fails', async () => {
            window.electronAPI.appUninstall.mockResolvedValue({ok: false, error: 'boom'});
            renderSidebar();
            clickUninstall();

            expect(await screen.findByText(/La désinstallation a échoué.*boom/)).toBeTruthy();
        });

        it('shows nothing when the native confirm is canceled', async () => {
            window.electronAPI.appUninstall.mockResolvedValue({ok: false, canceled: true});
            renderSidebar();
            clickUninstall();

            await waitFor(() => expect(window.electronAPI.appUninstall).toHaveBeenCalled());
            expect(screen.queryByRole('alert')).toBeNull();
        });

        it('shows the Linux info message in data-only mode', async () => {
            window.electronAPI.appUninstall.mockResolvedValue({ok: true, mode: 'data-only'});
            renderSidebar();
            clickUninstall();

            expect(await screen.findByText(/sudo apt remove kaeros/)).toBeTruthy();
        });
    });

    describe('settings menu', () => {
        function renderSidebar() {
            render(<Sidebar screen="regie" onNavigate={() => {}} sessionRunning={false} musicPlaying={false}/>);
            fireEvent.click(screen.getByRole('button', {name: /Réglages/}));
        }

        const importItem = () => screen.getByRole('menuitem', {name: 'Importer…'});

        it('is closed by default and opens on click', () => {
            render(<Sidebar screen="regie" onNavigate={() => {}} sessionRunning={false} musicPlaying={false}/>);
            expect(screen.queryByRole('menu')).toBeNull();
            fireEvent.click(screen.getByRole('button', {name: /Réglages/}));
            expect(screen.getByRole('menu')).toBeTruthy();
        });

        it('closes on outside click', () => {
            renderSidebar();
            fireEvent.mouseDown(document.body);
            expect(screen.queryByRole('menu')).toBeNull();
        });

        it('closes on Escape', () => {
            renderSidebar();
            fireEvent.keyDown(document, {key: 'Escape'});
            expect(screen.queryByRole('menu')).toBeNull();
        });

        it('closes after choosing an item', async () => {
            window.electronAPI.dataImport.mockResolvedValue({ok: false, canceled: true});
            renderSidebar();
            fireEvent.click(importItem());
            expect(screen.queryByRole('menu')).toBeNull();
            await waitFor(() => expect(window.electronAPI.dataImport).toHaveBeenCalled());
        });

        it('lists import, export and uninstall in the menu', () => {
            renderSidebar();
            expect(screen.getByRole('menuitem', {name: 'Importer…'})).toBeTruthy();
            expect(screen.getByRole('menuitem', {name: 'Exporter…'})).toBeTruthy();
            expect(screen.getByRole('menuitem', {name: 'Désinstaller…'})).toBeTruthy();
        });

        it('opens the export dialog from the export item', async () => {
            renderSidebar();
            fireEvent.click(screen.getByRole('menuitem', {name: 'Exporter…'}));
            expect(await screen.findByRole('dialog')).toBeTruthy();
            expect(screen.queryByRole('menu')).toBeNull();
        });

        it('shows the exported path after a successful export', async () => {
            window.electronAPI.dataExport.mockResolvedValue({ok: true, path: '/tmp/kaeros.zip', missingTracks: 2});
            renderSidebar();
            fireEvent.click(screen.getByRole('menuitem', {name: 'Exporter…'}));
            fireEvent.click(await screen.findByRole('checkbox', {name: /Météo/}));
            fireEvent.click(screen.getByRole('button', {name: 'Exporter'}));

            expect(await screen.findByText(/Exporté : \/tmp\/kaeros\.zip.*2 musiques ou bruitages ignorés/)).toBeTruthy();
            expect(screen.queryByRole('dialog')).toBeNull();
        });

        it('lists every imported part', async () => {
            window.electronAPI.dataImport.mockResolvedValue({ok: true, imported: {
                meteo: {debut: '1965-01-01', fin: '2026-12-31'},
                evenements: {debut: '1965-01-01', fin: '2026-12-01'},
                films: {debut: '1965-01-06', fin: '2026-11-25'},
                hits: {debut: '1965-01-02', fin: '2026-12-04'},
                tracks: {created: 150, updated: 0, missing: 0, invalid: 0},
                sessions: 2,
            }});
            renderSidebar();
            fireEvent.click(importItem());
            expect(await screen.findByText('Importé : météo 1965 – 2026, événements 1965 – 2026, films 1965 – 2026, hits 1965 – 2026, 150 musiques créées, 0 mises à jour, 2 sessions')).toBeTruthy();
        });

        it('counts the imported dated events', async () => {
            window.electronAPI.dataImport.mockResolvedValue({ok: true, imported: {evenementsDates: {created: 1, updated: 3}}});
            renderSidebar();
            fireEvent.click(importItem());
            expect(await screen.findByText('Importé : 1 événement daté créé, 3 événements datés mis à jour')).toBeTruthy();
        });

        it('only lists the parts present', async () => {
            window.electronAPI.dataImport.mockResolvedValue({ok: true, imported: {
                meteo: {debut: '1965-01-01', fin: '2024-12-31'},
            }});
            renderSidebar();
            fireEvent.click(importItem());
            expect(await screen.findByText('Importé : météo 1965 – 2024')).toBeTruthy();
        });

        it('adds the missing MP3 count when tracks are missing', async () => {
            window.electronAPI.dataImport.mockResolvedValue({ok: true, imported: {
                tracks: {created: 1, updated: 1, missing: 3, invalid: 0},
            }});
            renderSidebar();
            fireEvent.click(importItem());
            expect(await screen.findByText('Importé : 1 musique créée, 1 mise à jour, 3 MP3 introuvables')).toBeTruthy();
        });

        it('lists imported themes', async () => {
            window.electronAPI.dataImport.mockResolvedValue({ok: true, imported: {
                themes: {created: 2, updated: 1, invalid: 0},
            }});
            renderSidebar();
            fireEvent.click(importItem());
            expect(await screen.findByText('Importé : 2 thèmes créés, 1 thème mis à jour')).toBeTruthy();
        });

        it('shows nothing when the import is canceled', async () => {
            window.electronAPI.dataImport.mockResolvedValue({ok: false, canceled: true});
            renderSidebar();
            fireEvent.click(importItem());
            await waitFor(() => expect(window.electronAPI.dataImport).toHaveBeenCalled());
            await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
            expect(screen.queryByRole('alert')).toBeNull();
        });

        it.each([
            ['invalid', "Fichier invalide : ce n'est pas un export Kaeros"],
            ['version', 'Version de fichier non prise en charge'],
            ['step', 'Une étape du fichier est invalide ou de type inconnu'],
            ['invalid-header', 'Fichier illisible ou colonnes manquantes'],
            ['generic', "L'import a échoué"],
            ['unknown', "L'import a échoué"],
        ])('shows the %s error message', async (code, text) => {
            window.electronAPI.dataImport.mockResolvedValue({ok: false, error: code});
            renderSidebar();
            fireEvent.click(importItem());
            expect(await screen.findByText(text)).toBeTruthy();
            expect(screen.getByRole('alert')).toBeTruthy();
        });

        it('shows the generic error when the import rejects', async () => {
            window.electronAPI.dataImport.mockRejectedValue(new Error('boom'));
            renderSidebar();
            fireEvent.click(importItem());
            expect(await screen.findByText("L'import a échoué")).toBeTruthy();
        });
    });
});
