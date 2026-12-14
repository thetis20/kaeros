class Workflow {
    constructor(id, name, color, themeId, createdAt, updatedAt) {
        this.id = id;
        this.name = name;
        this.color = color;
        this.themeId = themeId || null;
        this.createdAt = createdAt || new Date();
        this.updatedAt = updatedAt || new Date();
    }
}

module.exports = Workflow
