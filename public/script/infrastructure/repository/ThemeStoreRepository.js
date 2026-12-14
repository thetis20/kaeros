const ThemeRepository = require('../../application/port/repository/ThemeRepository.js');
const store = require('./store.js');

class ThemeStoreRepository extends ThemeRepository {
    async create(theme) { store.appendToArray('themes', theme) }
    async update(id, theme) {
        const themes = store.get('themes') || []
        store.set('themes', themes.map(t => t.id === id ? theme : t))
    }
    async delete(id) {
        const themes = store.get('themes') || []
        store.set('themes', themes.filter(t => t.id !== id))
    }
    async getAll() { return store.get('themes') || [] }
    async getById(id) {
        const themes = store.get('themes') || []
        return themes.find(t => t.id === id) || null
    }
}
module.exports = ThemeStoreRepository;
