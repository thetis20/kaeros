class Audio {
    constructor(id, name, src, tags, startOffsetMs = 0, createdAt, updatedAt, options = {}) {
        this.id = id;
        this.name = name;
        this.src = src;
        this.tags = tags;
        this.startOffsetMs = startOffsetMs;
        this.createdAt = createdAt || new Date();
        this.updatedAt = updatedAt || new Date();
        this.kind = options.kind || 'musique';
        for (const field of ['artiste', 'titre', 'annee', 'datePremiereN1', 'semainesN1']) {
            if (options[field] !== undefined) {
                this[field] = options[field];
            }
        }
    }
}

module.exports = Audio
