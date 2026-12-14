class ThemeRepository {

    /**
     * @param {Theme} theme
     */
    async create(theme) {
        throw new Error("Not implemented");
    }

    /**
     * @param {string} id
     * @param {Theme} theme
     */
    async update(id, theme) {
        throw new Error("Not implemented");
    }

    /**
     * @param {string} id
     */
    async delete(id) {
        throw new Error("Not implemented");
    }

    /**
     * @returns {Promise<Theme[]>}
     */
    async getAll() {
        throw new Error("Not implemented");
    }

    /**
     * @param {string} id
     * @returns {Promise<Theme|null>}
     */
    async getById(id) {
        throw new Error("Not implemented");
    }
}

module.exports = ThemeRepository;
