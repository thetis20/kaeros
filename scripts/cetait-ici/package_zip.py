"""Empaquette les JSON météo et événements dans un zip importable par l'application."""
import argparse
import datetime
import json
import os
import re
import sys
import tempfile
import zipfile

DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
NOM_METEO = "meteo-angers.json"
NOM_EVENEMENTS = "evenements.json"
NOM_FILMS = "films.json"
NOM_MUSIQUE = "musique.json"
NOM_MANIFEST = "manifest.json"


def charger(chemin):
    with open(os.path.expanduser(chemin), encoding="utf-8") as f:
        data = json.load(f)
    valider(data, chemin)
    return data


def valider(data, nom):
    if not isinstance(data, dict):
        raise ValueError(f"{nom} : objet JSON attendu")
    for cle in data:
        if not DATE.match(cle):
            raise ValueError(f"{nom} : clé invalide {cle!r}")


def bornes(dates):
    dates = sorted(dates)
    return (dates[0], dates[-1]) if dates else (None, None)


def build_manifest(meteo, evenements, ville, now, films=None, musique=None):
    m_debut, m_fin = bornes(meteo)
    jours_evt = [d for d, v in evenements.items() if v]
    e_debut, e_fin = bornes(jours_evt)
    manifest = {
        "format": "kaeros-cetait-ici",
        "version": 1,
        "generatedAt": now.astimezone(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "meteo": {"ville": ville, "debut": m_debut, "fin": m_fin, "jours": len(meteo)},
        "evenements": {"debut": e_debut, "fin": e_fin, "jours": len(jours_evt)},
    }
    if films is not None:
        jours_films = [d for d, v in films.items() if v]
        f_debut, f_fin = bornes(jours_films)
        manifest["films"] = {"debut": f_debut, "fin": f_fin, "jours": len(jours_films),
                             "films": sum(len(films[d]) for d in jours_films)}
    if musique is not None:
        semaines = [d for d, v in musique.items() if v]
        mu_debut, mu_fin = bornes(semaines)
        manifest["musique"] = {"debut": mu_debut, "fin": mu_fin, "semaines": len(semaines)}
    return manifest


def dumps(data):
    return json.dumps(data, separators=(",", ":"), ensure_ascii=False, sort_keys=True)


def write_zip(out, meteo, evenements, manifest, films=None, musique=None):
    out = os.path.expanduser(out)
    dossier = os.path.dirname(os.path.abspath(out))
    os.makedirs(dossier, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=dossier, suffix=".tmp")
    os.close(fd)
    try:
        with zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as z:
            z.writestr(NOM_METEO, dumps(meteo))
            z.writestr(NOM_EVENEMENTS, dumps(evenements))
            if films is not None:
                z.writestr(NOM_FILMS, dumps(films))
            if musique is not None:
                z.writestr(NOM_MUSIQUE, dumps(musique))
            z.writestr(NOM_MANIFEST, json.dumps(manifest, indent=2, ensure_ascii=False))
        os.replace(tmp, out)
    except BaseException:
        if os.path.exists(tmp):
            os.remove(tmp)
        raise
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--meteo", default="~/data/cetait-ici/out/meteo-angers.json")
    parser.add_argument("--evenements", default="~/data/cetait-ici/out/evenements.json")
    parser.add_argument("--films", default="~/data/cetait-ici/out/films.json")
    parser.add_argument("--musique", default="~/data/cetait-ici/out/musique.json")
    parser.add_argument("--ville", default="Angers")
    parser.add_argument("--out", default="~/data/cetait-ici/cetait-ici.zip")
    args = parser.parse_args()

    meteo = charger(args.meteo)
    evenements = charger(args.evenements)
    films = charger(args.films) if os.path.exists(os.path.expanduser(args.films)) else None
    if films is None:
        print(f"avertissement : {args.films} introuvable, zip sans films", file=sys.stderr)
    musique = charger(args.musique) if os.path.exists(os.path.expanduser(args.musique)) else None
    if musique is None:
        print(f"avertissement : {args.musique} introuvable, zip sans musique", file=sys.stderr)
    manifest = build_manifest(meteo, evenements, args.ville, datetime.datetime.now(datetime.timezone.utc),
                              films, musique)
    out = write_zip(args.out, meteo, evenements, manifest, films, musique)
    print(json.dumps(manifest, indent=2, ensure_ascii=False), file=sys.stderr)
    print(f"{out} : {os.path.getsize(out)} octets", file=sys.stderr)


if __name__ == "__main__":
    main()
