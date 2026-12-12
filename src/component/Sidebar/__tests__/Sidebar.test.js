import '../../../lib/i18n';
import {render, screen, fireEvent, waitFor} from '@testing-library/react';
import Sidebar from '../Sidebar';

describe('Sidebar', () => {
    beforeEach(() => {
        window.electronAPI = {
            appUninstall: jest.fn().mockResolvedValue({ok: true, mode: 'mac-trash'}),
            historicalDataImport: jest.fn(),
        };
    });

    it('highlights the active screen and calls onNavigate when clicking another item', () => {
        const onNavigate = jest.fn();
        render(<Sidebar screen="regie" onNavigate={onNavigate} sessionRunning={false} musicPlaying={false}/>);

        expect(screen.getByRole('button', {name: /Régie/})).toHaveClass('active');
        expect(screen.getByRole('button', {name: /Musique/})).not.toHaveClass('active');

        fireEvent.click(screen.getByRole('button', {name: /Musique/}));
        expect(onNavigate).toHaveBeenCalledWith('musique');

        fireEvent.click(screen.getByRole('button', {name: /Sessions/}));
        expect(onNavigate).toHaveBeenCalledWith('sessions');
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

        const importItem = () => screen.getByRole('menuitem', {name: /Importer les données/});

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
            window.electronAPI.historicalDataImport.mockResolvedValue({ok: false, canceled: true});
            renderSidebar();
            fireEvent.click(importItem());
            expect(screen.queryByRole('menu')).toBeNull();
            await waitFor(() => expect(window.electronAPI.historicalDataImport).toHaveBeenCalled());
        });

        it('shows the success message with the covered years', async () => {
            window.electronAPI.historicalDataImport.mockResolvedValue({ok: true, manifest: {
                meteo: {debut: '1965-01-01', fin: '2024-12-31'},
                evenements: {debut: '1900-01-01', fin: '2024-12-31'},
            }});
            renderSidebar();
            fireEvent.click(importItem());
            expect(await screen.findByText('Données importées : météo 1965 – 2024, événements 1900 – 2024')).toBeTruthy();
        });

        it('adds the film years to the success message when films are imported', async () => {
            window.electronAPI.historicalDataImport.mockResolvedValue({ok: true, manifest: {
                meteo: {debut: '1965-01-01', fin: '2024-12-31'},
                evenements: {debut: '1965-01-01', fin: '2026-12-01'},
                films: {debut: '1965-01-06', fin: '2026-11-25'},
            }});
            renderSidebar();
            fireEvent.click(importItem());
            expect(await screen.findByText('Données importées : météo 1965 – 2024, événements 1965 – 2026, films 1965 – 2026')).toBeTruthy();
        });

        it('adds the chart years to the success message when hits are imported', async () => {
            window.electronAPI.historicalDataImport.mockResolvedValue({ok: true, manifest: {
                meteo: {debut: '1965-01-01', fin: '2024-12-31'},
                evenements: {debut: '1965-01-01', fin: '2026-12-01'},
                films: {debut: '1965-01-06', fin: '2026-11-25'},
                musique: {debut: '1965-01-02', fin: '2026-12-04', semaines: 3230},
            }});
            renderSidebar();
            fireEvent.click(importItem());
            expect(await screen.findByText('Données importées : météo 1965 – 2024, événements 1965 – 2026, films 1965 – 2026, tubes 1965 – 2026')).toBeTruthy();
        });

        it('shows nothing when the import is canceled', async () => {
            window.electronAPI.historicalDataImport.mockResolvedValue({ok: false, canceled: true});
            renderSidebar();
            fireEvent.click(importItem());
            await waitFor(() => expect(window.electronAPI.historicalDataImport).toHaveBeenCalled());
            await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
            expect(screen.queryByRole('alert')).toBeNull();
        });

        it.each([
            ['invalid', "Fichier invalide : ce n'est pas un export « C'était ici »"],
            ['version', 'Version de fichier non prise en charge'],
            ['generic', "L'import a échoué"],
        ])('shows the %s error message', async (code, text) => {
            window.electronAPI.historicalDataImport.mockResolvedValue({ok: false, error: code});
            renderSidebar();
            fireEvent.click(importItem());
            expect(await screen.findByText(text)).toBeTruthy();
            expect(screen.getByRole('alert')).toBeTruthy();
        });
    });
});
