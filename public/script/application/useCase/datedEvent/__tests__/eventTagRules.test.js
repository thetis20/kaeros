const {tagsForText} = require('../eventTagRules.js');

describe('eventTagRules', () => {
    it.each([
        ['Formule 1 : Grand Prix automobile de Belgique.', ['Sport']],
        ['Élections législatives et présidentielle pluralistes au Sénégal.', ['Politique']],
        ['Mort de Serge Gainsbourg, compositeur et chanteur.', ['Musique', 'Décès']],
        ['Mort de Simone de Beauvoir, écrivain français.', ['Culture', 'Décès']],
        ['Décès de Walter Lini père de l\'indépendance du Vanuatu', ['Politique', 'Décès']],
        ['Le prix Nobel de physique est attribué à Manabe.', ['Sciences']],
        ['Le séisme de magnitude 7 fait 300 morts.', ['Catastrophe']],
        ['Ouverture du procès de l\'ancien dictateur devant la Cour d\'assises.', ['Justice']],
        ['Marion Cotillard reçoit l\'Oscar de la meilleure actrice.', ['Cinéma']],
        ['Rien de particulier ce jour-là.', []],
    ])('tags %j as %j', (text, expected) => {
        expect(tagsForText(text).sort()).toEqual([...expected].sort());
    });

    it('does not tag a mass death in an attack as Décès', () => {
        expect(tagsForText('Un attentat fait 12 morts à Bagdad.')).toEqual(['Conflit']);
        expect(tagsForText('L\'accident du vol 193 Tara Air fait 23 morts au Népal.')).toEqual(['Catastrophe']);
        expect(tagsForText('Mort de 12 personnes dans un incendie.')).not.toContain('Décès');
        expect(tagsForText('Une fillette de six ans meurt tuée par ses deux chiens.')).not.toContain('Décès');
        expect(tagsForText('Un attentat-suicide de Daech fait 9 morts.')).not.toContain('Décès');
    });

    it('does not confuse the death penalty or a figurative death with a person\'s death', () => {
        expect(tagsForText('Le Kazakhstan abolit la peine de mort.')).not.toContain('Décès');
        expect(tagsForText('Il est condamné à mort de façon expéditive.')).not.toContain('Décès');
    });

    it('separates match, coupe and marche traps', () => {
        expect(tagsForText('Match de football entre la France et l\'Italie.')).toContain('Sport');
        expect(tagsForText('Un match nul des négociateurs.')).not.toContain('Sport');
        expect(tagsForText('Coupe de cheveux historique du président.')).not.toContain('Sport');
        expect(tagsForText('Coupe du monde de rugby.')).toContain('Sport');
        expect(tagsForText('Marche pour les sciences dans plusieurs pays.')).toEqual([]);
        expect(tagsForText('Le marché commun entre en vigueur.')).toContain('Économie');
        expect(tagsForText('Marche des fiertés à Paris.')).toEqual([]);
    });

    it('matches whole words only', () => {
        expect(tagsForText('Les bourses d\'études sont revalorisées.')).toContain('Économie');
        expect(tagsForText('Une rallyeuse inconnue.')).not.toContain('Sport');
        expect(tagsForText('Il parle de l\'orchestration du plan.')).not.toContain('Musique');
        expect(tagsForText('Roman Polanski est arrêté.')).not.toContain('Culture');
    });

    it('allows several tags and ignores accents and case', () => {
        expect(tagsForText('FRANCE : LE PREMIER MINISTRE ANNONCE LES JEUX OLYMPIQUES').sort()).toEqual(['Politique', 'Sport']);
        expect(tagsForText('Séisme à Haïti')).toEqual(['Catastrophe']);
    });

    it('tags a Premier ministre as Politique and nothing else', () => {
        expect(tagsForText('Le Premier ministre annonce un plan.')).toEqual(['Politique']);
    });
});
