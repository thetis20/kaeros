#!/usr/bin/python3
"""Convertit le CSV météo d'Angers en JSON statique { "YYYY-MM-DD": [tmin, tmax, "résumé", précipitations_mm] }.

Les précipitations ne sont ajoutées que si le CSV a la colonne precip_mm."""
import argparse
import csv
import datetime
import json
import os
import sys

SORTIE_DEFAUT = "~/data/cetait-ici/out/meteo-angers.json"


def to_float(valeur):
    valeur = (valeur or "").strip()
    if not valeur:
        return None
    try:
        return float(valeur)
    except ValueError:
        return None


def parse_csv(lignes):
    """Retourne (meteo, nb_lignes, doublons). Les lignes tronquées ou invalides sont ignorées."""
    meteo = {}
    nb_lignes = 0
    doublons = 0
    lecteur = csv.reader(lignes)
    en_tete = next(lecteur, None)
    if not en_tete:
        return meteo, 0, 0
    index = {nom: i for i, nom in enumerate(en_tete)}
    for ligne in lecteur:
        if len(ligne) < len(en_tete):
            continue
        date = ligne[index["date"]].strip()
        try:
            datetime.date.fromisoformat(date)
        except ValueError:
            continue
        nb_lignes += 1
        if date in meteo:
            doublons += 1
        jour = [
            to_float(ligne[index["tmin_c"]]),
            to_float(ligne[index["tmax_c"]]),
            ligne[index["resume"]].strip(),
        ]
        if "precip_mm" in index:
            jour.append(to_float(ligne[index["precip_mm"]]))
        meteo[date] = jour
    return meteo, nb_lignes, doublons


def jours_manquants(dates):
    if not dates:
        return []
    debut = datetime.date.fromisoformat(min(dates))
    fin = datetime.date.fromisoformat(max(dates))
    presents = set(dates)
    manquants = []
    jour = debut
    while jour <= fin:
        if jour.isoformat() not in presents:
            manquants.append(jour.isoformat())
        jour += datetime.timedelta(days=1)
    return manquants


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--csv", default="~/data/angers.csv")
    parser.add_argument("--out", default=SORTIE_DEFAUT)
    args = parser.parse_args()

    with open(os.path.expanduser(args.csv), encoding="utf-8", newline="") as f:
        meteo, nb_lignes, doublons = parse_csv(f)

    args.out = os.path.expanduser(args.out)
    os.makedirs(os.path.dirname(args.out), exist_ok=True)
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(meteo, f, separators=(",", ":"), ensure_ascii=False, sort_keys=True)

    dates = sorted(meteo)
    manquants = jours_manquants(dates)
    print(f"lignes valides : {nb_lignes}", file=sys.stderr)
    print(f"jours uniques : {len(meteo)}", file=sys.stderr)
    if dates:
        print(f"première date : {dates[0]}, dernière date : {dates[-1]}", file=sys.stderr)
    print(f"doublons (dernier conservé) : {doublons}", file=sys.stderr)
    print(f"jours manquants : {len(manquants)} {manquants[:10]}", file=sys.stderr)
    print(f"écrit : {args.out}", file=sys.stderr)


if __name__ == "__main__":
    main()
