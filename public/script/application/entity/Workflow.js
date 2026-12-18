class Workflow {
    constructor(id, name, themeId, createdAt, updatedAt) {
        this.id = id;
        this.name = name;
        this.themeId = themeId || null;
        this.createdAt = createdAt || new Date();
        this.updatedAt = updatedAt || new Date();
    }
}

module.exports = Workflow
