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


def build_manifest(meteo, evenements, ville, now):
    m_debut, m_fin = bornes(meteo)
    jours_evt = [d for d, v in evenements.items() if v]
    e_debut, e_fin = bornes(jours_evt)
    return {
        "format": "kaeros-cetait-ici",
        "version": 1,
        "generatedAt": now.astimezone(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "meteo": {"ville": ville, "debut": m_debut, "fin": m_fin, "jours": len(meteo)},
        "evenements": {"debut": e_debut, "fin": e_fin, "jours": len(jours_evt)},
    }


def dumps(data):
    return json.dumps(data, separators=(",", ":"), ensure_ascii=False, sort_keys=True)


def write_zip(out, meteo, evenements, manifest):
    out = os.path.expanduser(out)
    dossier = os.path.dirname(os.path.abspath(out))
    os.makedirs(dossier, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=dossier, suffix=".tmp")
    os.close(fd)
    try:
        with zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as z:
            z.writestr(NOM_METEO, dumps(meteo))
            z.writestr(NOM_EVENEMENTS, dumps(evenements))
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
    parser.add_argument("--ville", default="Angers")
    parser.add_argument("--out", default="~/data/cetait-ici/cetait-ici.zip")
    args = parser.parse_args()

    meteo = charger(args.meteo)
    evenements = charger(args.evenements)
    manifest = build_manifest(meteo, evenements, args.ville, datetime.datetime.now(datetime.timezone.utc))
    out = write_zip(args.out, meteo, evenements, manifest)
    print(json.dumps(manifest, indent=2, ensure_ascii=False), file=sys.stderr)
    print(f"{out} : {os.path.getsize(out)} octets", file=sys.stderr)


if __name__ == "__main__":
    main()
