const os = require('os');
const fs = require('fs');
const Store = require('electron-store').default;

describe('ThemeStoreRepository', () => {
    let tempStore;
    let ThemeStoreRepository;
    let repository;

    beforeEach(() => {
        jest.resetModules();
        tempStore = new Store({
            name: 'test-themes-' + Date.now() + '-' + Math.random().toString(36).slice(2),
            cwd: os.tmpdir(),
        });
        jest.doMock('../store.js', () => tempStore);
        ThemeStoreRepository = require('../ThemeStoreRepository');
        repository = new ThemeStoreRepository();
    });

    afterEach(() => {
        if (fs.existsSync(tempStore.path)) fs.unlinkSync(tempStore.path);
        jest.dontMock('../store.js');
    });

    it('starts with an empty list', async () => {
        expect(await repository.getAll()).toEqual([]);
    });

    it('creates and lists themes without overwriting previous ones', async () => {
        const a = {id: 't1', name: 'Noel', imageBackground: '/a.png', dubbingBackground: null};
        const b = {id: 't2', name: 'Ete', imageBackground: null, dubbingBackground: '/b.png'};
        await repository.create(a);
        await repository.create(b);

        expect(await repository.getAll()).toEqual([a, b]);
    });

    it('gets a theme by id or null when unknown', async () => {
        const a = {id: 't1', name: 'Noel'};
        await repository.create(a);

        expect(await repository.getById('t1')).toEqual(a);
        expect(await repository.getById('nope')).toBeNull();
    });

    it('updates a theme in place', async () => {
        await repository.create({id: 't1', name: 'Noel'});
        await repository.create({id: 't2', name: 'Ete'});

        await repository.update('t1', {id: 't1', name: 'Noel 2'});

        expect(await repository.getAll()).toEqual([{id: 't1', name: 'Noel 2'}, {id: 't2', name: 'Ete'}]);
    });

    it('deletes a theme', async () => {
        await repository.create({id: 't1', name: 'Noel'});
        await repository.create({id: 't2', name: 'Ete'});

        await repository.delete('t1');

        expect(await repository.getAll()).toEqual([{id: 't2', name: 'Ete'}]);
    });
});
