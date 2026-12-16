const makeRepository = (initial = []) => {
    let events = [...initial];
    return {
        exists: () => true,
        getAll: () => events,
        saveAll: jest.fn((next) => {
            events = [...next];
        }),
        reset: jest.fn(),
    };
};

const event = (over = {}) => ({
    id: 'e1',
    titre: 'Titre',
    description: '',
    debut: '2024-07-26',
    heureDebut: null,
    fin: null,
    heureFin: null,
    afficherDu: '2024-07-26',
    afficherAu: '2024-07-26',
    tags: [],
    score: 0,
    ...over,
});

module.exports = {makeRepository, event};
