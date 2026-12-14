class Theme {
    constructor(id, name, imageBackground, dubbingBackground, createdAt, updatedAt) {
        this.id = id;
        this.name = name;
        this.imageBackground = imageBackground || null;
        this.dubbingBackground = dubbingBackground || null;
        this.createdAt = createdAt || new Date();
        this.updatedAt = updatedAt || new Date();
    }
}

module.exports = Theme
