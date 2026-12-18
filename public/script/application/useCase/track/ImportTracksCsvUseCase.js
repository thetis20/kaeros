const path = require('path');
const Audio = require("../../entity/Audio");
const ValidTrackUseCase = require("./ValidTrackUseCase");

const REQUIRED_COLUMNS = ['uuid', 'artiste', 'titre', 'fichier_mp3'];

function parseCsv(text) {
    const rows = [];
    let row = [];
    let field = '';
    let quoted = false;

    for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (quoted) {
            if (c === '"' && text[i + 1] === '"') {
                field += '"';
                i++;
            } else if (c === '"') {
                quoted = false;
            } else {
                field += c;
            }
        } else if (c === '"') {
            quoted = true;
        } else if (c === ',') {
            row.push(field);
            field = '';
        } else if (c === '\n' || c === '\r') {
            if (c === '\r' && text[i + 1] === '\n') i++;
            row.push(field);
            rows.push(row);
            row = [];
            field = '';
        } else {
            field += c;
        }
    }
    if (field !== '' || row.length > 0) {
        row.push(field);
        rows.push(row);
    }

    return rows.filter(r => r.some(cell => cell.trim() !== ''));
}

class ImportTracksCsvUseCase {

    /**
     * @param {TrackRepository} trackRepository
     * @param {typeof import('fs')} fs
     * @param {?import('../../port/ManagedMediaFiles')} mediaFiles
     * @param {?{execute: (candidates: (?string)[]) => Promise<void>}} removeUnusedMediaUseCase
     */
    constructor(trackRepository, fs = require('fs'), mediaFiles = null, removeUnusedMediaUseCase = null) {
        this.trackRepository = trackRepository;
        this.fs = fs;
        this.mediaFiles = mediaFiles;
        this.removeUnusedMediaUseCase = removeUnusedMediaUseCase;
        this.validTrackUseCase = new ValidTrackUseCase();
    }

    /**
     * @param {string} csvPath
     */
    async execute(csvPath) {
        let rows;
        try {
            rows = parseCsv(this.fs.readFileSync(csvPath, 'utf8').replace(/^﻿/, ''));
        } catch (e) {
            return {ok: false, error: 'unreadable'};
        }

        const header = (rows.shift() || []).map(h => h.trim());
        if (REQUIRED_COLUMNS.some(column => !header.includes(column))) {
            return {ok: false, error: 'invalid-header'};
        }
        const column = name => header.indexOf(name);
        const cell = (row, name) => {
            const index = column(name);
            return index === -1 || row[index] === undefined ? '' : row[index].trim();
        };

        const existingTracks = await this.trackRepository.getAll();
        const existingById = new Map(existingTracks.map(t => [t.id, t]));

        const result = {ok: true, created: 0, updated: 0, missing: 0, invalid: 0};
        const replacedSources = [];

        for (const row of rows) {
            const id = cell(row, 'uuid');
            const src = path.resolve(path.dirname(csvPath), cell(row, 'fichier_mp3'));
            if (!cell(row, 'fichier_mp3') || !this.fs.existsSync(src)) {
                result.missing++;
                continue;
            }

            const artiste = cell(row, 'artiste');
            const titre = cell(row, 'titre');
            const fields = {
                kind: 'musique',
                artiste,
                titre,
                annee: cell(row, 'annee'),
            };
            const name = `${artiste} — ${titre}`;
            const existing = existingById.get(id);

            let track;
            if (existing) {
                track = {...existing, ...fields, src, name, updatedAt: new Date()};
            } else {
                track = new Audio(id, name, src, [], 0, undefined, undefined, {});
                Object.assign(track, fields);
            }

            try {
                if (!id) throw new Error('Invalid track id');
                this.validTrackUseCase.execute(track);
            } catch (e) {
                result.invalid++;
                continue;
            }

            if (this.mediaFiles) {
                track.src = await this.mediaFiles.adopt(track.src, 'tracks', id);
            }

            if (existing) {
                await this.trackRepository.update(id, track);
                if (existing.src && existing.src !== track.src) replacedSources.push(existing.src);
                existingById.set(id, track);
                result.updated++;
            } else {
                await this.trackRepository.create(track);
                existingById.set(id, track);
                result.created++;
            }
        }

        if (this.removeUnusedMediaUseCase && replacedSources.length > 0) {
            try {
                await this.removeUnusedMediaUseCase.execute(replacedSources);
            } catch (error) {
                console.error('Track media cleanup failed', error);
            }
        }

        return result;
    }

}

module.exports = ImportTracksCsvUseCase;
