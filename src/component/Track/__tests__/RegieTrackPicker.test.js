import '../../../lib/i18n';
import {render, screen, fireEvent, within} from '@testing-library/react';
import RegieTrackPicker from '../RegieTrackPicker';

const tags = [
    {id: 'tag1', name: 'Musique', color: '#4C6EFF'},
    {id: 'tag2', name: 'Bruitage', color: '#F76707'},
    {id: 'tag3', name: 'Disco', color: '#AE3EC9'},
];

const tracks = [
    {id: 't1', name: 'Générique', src: '/tmp/t1.mp3', tags: ['tag1']},
    {id: 't2', name: 'Applaudissements', src: '/tmp/t2.mp3', tags: ['tag2']},
    {id: 't3', name: 'Disco Fever', src: '/tmp/t3.mp3', tags: ['tag3']},
];

describe('RegieTrackPicker', () => {
    it('shows every track under "Tous" by default', () => {
        render(<RegieTrackPicker tracks={tracks} tags={tags} playingIds={[]} onStart={() => {}}/>);

        expect(screen.getByText('Générique')).toBeTruthy();
        expect(screen.getByText('Applaudissements')).toBeTruthy();
        expect(screen.getByText('Disco Fever')).toBeTruthy();
    });

    it('filters tracks by tag when a tag tab is clicked', () => {
        render(<RegieTrackPicker tracks={tracks} tags={tags} playingIds={[]} onStart={() => {}}/>);
        fireEvent.click(screen.getByRole('button', {name: 'Bruitage'}));

        expect(screen.getByText('Applaudissements')).toBeTruthy();
        expect(screen.queryByText('Générique')).toBeNull();
        expect(screen.queryByText('Disco Fever')).toBeNull();
    });

    it('calls onStart with the matching track when its start button is clicked', () => {
        const onStart = jest.fn();
        render(<RegieTrackPicker tracks={tracks} tags={tags} playingIds={[]} onStart={onStart}/>);
        const row = screen.getByText('Générique').closest('.step-row');
        fireEvent.click(within(row).getByRole('button', {name: 'Démarrer'}));

        expect(onStart).toHaveBeenCalledWith(tracks[0]);
    });

    it('disables the button and shows "En cours" for a track whose id is in playingIds', () => {
        render(<RegieTrackPicker tracks={tracks} tags={tags} playingIds={['t1']} onStart={() => {}}/>);
        const row = screen.getByText('Générique').closest('.step-row');

        expect(within(row).getByRole('button', {name: 'En cours'})).toBeDisabled();
    });

    it('shows a pill for every tag on a track with several tags', () => {
        const multiTagTracks = [{id: 't4', name: 'Mashup', src: '/tmp/t4.mp3', tags: ['tag1', 'tag3']}];
        render(<RegieTrackPicker tracks={multiTagTracks} tags={tags} playingIds={[]} onStart={() => {}}/>);
        const row = screen.getByText('Mashup').closest('.step-row');

        expect(within(row).getByText('Musique')).toBeTruthy();
        expect(within(row).getByText('Disco')).toBeTruthy();
    });

    describe('used tags', () => {
        const mixed = [
            {id: 'm1', kind: 'musique', name: 'Chanson', src: '/a.mp3', tags: ['tag3'], datePremiereN1: '1985-04-20'},
            {id: 'm2', kind: 'musique', name: 'Récente', src: '/b.mp3', tags: ['tag1'], datePremiereN1: '2000-01-01'},
            {id: 'b1', kind: 'bruitage', name: 'Applaudissements', src: '/d.mp3', tags: ['tag2']},
        ];
        const barLabels = () => within(screen.getByRole('group', {name: 'tag-filter'})).getAllByRole('button').map((b) => b.textContent);

        it('offers only the tags used by the tracks of the tab, in the tags order', () => {
            const {unmount} = render(<RegieTrackPicker tracks={mixed} tags={tags} playingIds={[]} onStart={() => {}}/>);
            expect(barLabels()).toEqual(['Tous', 'Musique', 'Disco']);
            unmount();

            render(<RegieTrackPicker kind="bruitage" tracks={mixed} tags={tags} playingIds={[]} onStart={() => {}}/>);

            expect(barLabels()).toEqual(['Tous', 'Bruitage']);
        });

        it('takes the date filter into account when computing the used tags', () => {
            const {rerender} = render(<RegieTrackPicker tracks={mixed} tags={tags} playingIds={[]} onStart={() => {}} releasedBefore="1990-01-01"/>);
            expect(barLabels()).toEqual(['Tous', 'Disco']);

            fireEvent.click(screen.getByRole('button', {name: 'Tout afficher'}));
            expect(barLabels()).toEqual(['Tous', 'Musique', 'Disco']);

            rerender(<RegieTrackPicker tracks={mixed} tags={tags} playingIds={[]} onStart={() => {}} releasedBefore="1995-01-01"/>);
            expect(barLabels()).toEqual(['Tous', 'Disco']);
        });

        it('falls back to "Tous" when the active tag is no longer used', () => {
            const {rerender} = render(<RegieTrackPicker tracks={mixed} tags={tags} playingIds={[]} onStart={() => {}}/>);
            fireEvent.click(screen.getByRole('button', {name: 'Disco'}));
            expect(screen.queryByText('Récente')).toBeNull();

            rerender(<RegieTrackPicker tracks={[mixed[1]]} tags={tags} playingIds={[]} onStart={() => {}}/>);

            expect(screen.getByText('Récente')).toBeTruthy();
            expect(screen.getByRole('button', {name: 'Tous'})).toHaveClass('is-active');
        });

        it('hides the tag filter bar when no listed track carries a tag', () => {
            render(<RegieTrackPicker tracks={[{id: 'x', kind: 'musique', name: 'Nue', src: '/x.mp3', tags: []}]} tags={tags} playingIds={[]} onStart={() => {}}/>);

            expect(screen.queryByRole('group', {name: 'tag-filter'})).toBeNull();
            expect(screen.getByText('Nue')).toBeTruthy();
        });
    });

    describe('kinds', () => {
        const mixed = [
            {id: 'm1', kind: 'musique', name: 'Chanson', artiste: 'Goldman', titre: 'Je te donne', annee: 1985, src: '/a.mp3', tags: ['tag1'], datePremiereN1: '1985-04-20'},
            {id: 'm2', kind: 'musique', name: 'Récente', src: '/b.mp3', tags: ['tag1'], datePremiereN1: '2000-01-01'},
            {id: 'm3', kind: 'musique', name: 'Sans date', src: '/c.mp3', tags: ['tag1']},
            {id: 'b1', kind: 'bruitage', name: 'Applaudissements', src: '/d.mp3', tags: ['tag2']},
        ];
        const render_ = (props = {}) => render(<RegieTrackPicker tracks={mixed} tags={tags} playingIds={[]} onStart={() => {}} {...props}/>);

        it('shows only the tracks of the given kind, musiques by default, rendering the label', () => {
            const {unmount} = render_();
            expect(screen.getByText('Goldman — Je te donne · 1985')).toBeTruthy();
            expect(screen.queryByText('Applaudissements')).toBeNull();

            unmount();
            render_({kind: 'bruitage'});

            expect(screen.getByText('Applaudissements')).toBeTruthy();
            expect(screen.queryByText('Récente')).toBeNull();
        });

        it('combines kind and tag filters', () => {
            render_();
            fireEvent.click(screen.getByRole('button', {name: 'Musique'}));
            expect(screen.queryByText('Applaudissements')).toBeNull();
            expect(screen.queryByText('Sans date')).toBeTruthy();
            expect(screen.queryByRole('button', {name: 'Bruitage'})).toBeNull();
        });

        it('hides later and undated musiques when releasedBefore is set', () => {
            render_({releasedBefore: '1990-01-01'});

            expect(screen.getByText('Goldman — Je te donne · 1985')).toBeTruthy();
            expect(screen.queryByText('Récente')).toBeNull();
            expect(screen.queryByText('Sans date')).toBeNull();
            expect(screen.getByText('Musiques sorties avant le 1 janvier 1990')).toBeTruthy();
        });

        it('ignores releasedBefore for bruitages', () => {
            render_({kind: 'bruitage', releasedBefore: '1990-01-01'});

            expect(screen.getByText('Applaudissements')).toBeTruthy();
            expect(screen.queryByText(/Musiques sorties avant/)).toBeNull();
        });

        it('lists the musiques closest to releasedBefore first', () => {
            const dated = [
                {id: 'a', kind: 'musique', name: 'Ancienne', src: '/a.mp3', tags: [], datePremiereN1: '1970-05-01'},
                {id: 'b', kind: 'musique', name: 'Proche', src: '/b.mp3', tags: [], datePremiereN1: '1989-11-30'},
                {id: 'c', kind: 'musique', name: 'Milieu', src: '/c.mp3', tags: [], datePremiereN1: '1980-02-14'},
            ];
            render(<RegieTrackPicker tracks={dated} tags={tags} playingIds={[]} onStart={() => {}} releasedBefore="1990-01-01"/>);

            const names = screen.getAllByText(/^(Ancienne|Proche|Milieu)$/).map((el) => el.textContent);
            expect(names).toEqual(['Proche', 'Milieu', 'Ancienne']);
        });

        it('shows everything again with "Tout afficher" and resets when the date changes', () => {
            const {rerender} = render_({releasedBefore: '1990-01-01'});
            fireEvent.click(screen.getByRole('button', {name: 'Tout afficher'}));

            expect(screen.getByText('Récente')).toBeTruthy();
            expect(screen.getByText('Sans date')).toBeTruthy();
            expect(screen.queryByText(/Musiques sorties avant/)).toBeNull();

            rerender(<RegieTrackPicker tracks={mixed} tags={tags} playingIds={[]} onStart={() => {}} releasedBefore="1995-01-01"/>);

            expect(screen.queryByText('Récente')).toBeNull();
            expect(screen.getByText('Musiques sorties avant le 1 janvier 1995')).toBeTruthy();
        });

        it('does not filter or show the line without releasedBefore', () => {
            render_();
            expect(screen.getByText('Récente')).toBeTruthy();
            expect(screen.queryByRole('button', {name: 'Tout afficher'})).toBeNull();
        });
    });

    describe('pre-listening', () => {
        it('shows no cue button without onTogglePreview', () => {
            render(<RegieTrackPicker tracks={tracks} tags={tags} playingIds={[]} onStart={() => {}}/>);
            expect(screen.queryByRole('button', {name: 'Pré-écouter'})).toBeNull();
        });

        it('calls onTogglePreview without starting the track, even when it plays live', () => {
            const onStart = jest.fn();
            const onTogglePreview = jest.fn();
            render(<RegieTrackPicker tracks={tracks} tags={tags} playingIds={['t1']} onStart={onStart} onTogglePreview={onTogglePreview}/>);
            const row = screen.getByText('Générique').closest('.step-row');
            fireEvent.click(within(row).getByRole('button', {name: 'Pré-écouter'}));

            expect(onTogglePreview).toHaveBeenCalledWith(tracks[0]);
            expect(onStart).not.toHaveBeenCalled();
        });

        it('shows the stop label and pressed state only on the previewed track', () => {
            render(<RegieTrackPicker tracks={tracks} tags={tags} playingIds={[]} onStart={() => {}} previewId="t2" onTogglePreview={() => {}}/>);
            const row = screen.getByText('Applaudissements').closest('.step-row');

            expect(within(row).getByRole('button', {name: 'Arrêter la pré-écoute'})).toHaveAttribute('aria-pressed', 'true');
            expect(screen.getAllByRole('button', {name: 'Pré-écouter'})).toHaveLength(2);
        });
    });
});
