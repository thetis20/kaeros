#!/usr/bin/python3
"""Construit musique.json { "YYYY-MM-DD": ["Artiste", "Titre"] } : numéro un hebdomadaire des ventes de singles en France (fr.wikipedia)."""
import argparse
import datetime
import json
import os
import re
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from build_evenements import (  # noqa: E402
    API_FR, Client, _date_valide, clean_wikitext, parse_date_prefix,
)

SORTIE_DEFAUT = "~/data/cetait-ici/out/musique.json"
TITRE_PAGE = "Liste des titres musicaux numéro un en France en %d"
SEMAINES_MIN = 45

_ATTR_RE = re.compile(r"^\s*(?:[\w:-]+\s*=\s*(?:\"[^\"]*\"|'[^']*'|[^\s\"']+)\s*)+$")
_ROWSPAN_RE = re.compile(r"rowspan\s*=\s*[\"']?\s*(\d+)", re.I)
_COLSPAN_RE = re.compile(r"colspan\s*=\s*[\"']?\s*(\d+)", re.I)
_DATE_TPL_RE = re.compile(r"\{\{\s*date-?\s*\|([^{}]*)\}\}", re.I)
_SECTION_ALBUM_RE = re.compile(r"^=+[^=\n]*\balbums?\b[^=\n]*=+[ \t]*$", re.I | re.M)
_LIEN_TPL_RE =re.compile(r"\{\{\s*lien[^{}|]*\|([^{}]*)\}\}", re.I)


def _retire_refs(texte):
    texte = re.sub(r"<!--.*?-->", "", texte, flags=re.S)
    texte = re.sub(r"<ref[^>]*/>", "", texte, flags=re.I)
    return re.sub(r"<ref\b[^>]*>.*?</ref>", "", texte, flags=re.S | re.I)


def _decoupe(s, sep):
    """Coupe s sur sep, hors des [[...]] et {{...}}."""
    parts = []
    profondeur = 0
    debut = 0
    i = 0
    while i < len(s):
        deux = s[i:i + 2]
        if deux in ("[[", "{{"):
            profondeur += 1
            i += 2
        elif deux in ("]]", "}}"):
            profondeur = max(0, profondeur - 1)
            i += 2
        elif profondeur == 0 and s.startswith(sep, i):
            parts.append(s[debut:i])
            i += len(sep)
            debut = i
        else:
            i += 1
    parts.append(s[debut:])
    return parts


def _cellule(brut, entete):
    parts = _decoupe(brut, "|")
    attrs, contenu = "", brut
    if len(parts) > 1 and _ATTR_RE.match(parts[0]):
        attrs, contenu = parts[0], brut[len(parts[0]) + 1:]
    rs = _ROWSPAN_RE.search(attrs)
    cs = _COLSPAN_RE.search(attrs)
    return {"entete": entete, "texte": contenu.strip(),
            "rowspan": min(int(rs.group(1)), 200) if rs else 1,
            "colspan": min(int(cs.group(1)), 50) if cs else 1}


def _cellules_ligne(ligne):
    entete = ligne[0] == "!"
    corps = ligne[1:]
    seps = ("||", "!!") if entete else ("||",)
    morceaux = [corps]
    for sep in seps:
        morceaux = [p for m in morceaux for p in _decoupe(m, sep)]
    return [_cellule(m, entete) for m in morceaux]


def _grille(lignes):
    """Étend rowspan/colspan : liste de lignes de textes."""
    grille = []
    reports = {}
    for cellules in lignes:
        ligne = []

        def remplis():
            while len(ligne) in reports:
                restant, texte = reports[len(ligne)]
                ligne.append(texte)
                if restant <= 1:
                    del reports[len(ligne) - 1]
                else:
                    reports[len(ligne) - 1] = (restant - 1, texte)

        for c in cellules:
            remplis()
            debut = len(ligne)
            for k in range(c["colspan"]):
                ligne.append(c["texte"])
                if c["rowspan"] > 1:
                    reports[debut + k] = (c["rowspan"] - 1, c["texte"])
        remplis()
        grille.append(ligne)
    return grille


def parse_wikitable(texte):
    """Tables du wikitexte : [{"entetes": [[texte]], "lignes": [[texte]]}], rowspan et colspan étendus.

    Les lignes d'en-tête sont celles qui précèdent la première ligne contenant une cellule `|` ;
    un `!` dans une ligne de données (numéro de semaine) est une cellule de données."""
    tables = []
    profondeur = 0
    rangees = None
    for ligne in _retire_refs(texte).split("\n"):
        s = ligne.strip()
        if s.startswith("{|"):
            profondeur += 1
            if profondeur == 1:
                rangees = []
            continue
        if profondeur == 0:
            continue
        if s.startswith("|}"):
            profondeur -= 1
            if profondeur == 0:
                tables.append(_finalise_table(rangees))
            continue
        if profondeur > 1:
            continue
        if s.startswith("|-"):
            rangees.append([])
        elif s.startswith("|+"):
            continue
        elif s[:1] in ("|", "!"):
            if not rangees:
                rangees.append([])
            rangees[-1].extend(_cellules_ligne(s))
        elif s and rangees and rangees[-1]:
            rangees[-1][-1]["texte"] = (rangees[-1][-1]["texte"] + "\n" + s).strip()
    return tables


def _finalise_table(rangees):
    rangees = [r for r in rangees if r]
    n = 0
    while n < len(rangees) and all(c["entete"] for c in rangees[n]):
        n += 1
    return {"entetes": _grille(rangees[:n]), "lignes": _grille(rangees[n:])}


def _nom_colonne(entetes, j):
    noms = [clean_wikitext(r[j]).lower() for r in entetes if j < len(r)]
    noms = [n for n in noms if n]
    return noms[-1] if noms else ""


def _colonnes(table):
    nb = max((len(r) for r in table["entetes"]), default=0)
    noms = [_nom_colonne(table["entetes"], j) for j in range(nb)]
    trouve = {}
    for j, nom in enumerate(noms):
        if nom.startswith("date") or nom.startswith("sortie"):
            trouve.setdefault("date", j)
        elif nom.startswith("artiste"):
            trouve.setdefault("artiste", j)
        elif nom.startswith("titre"):
            trouve.setdefault("titre", j)
    return trouve if len(trouve) == 3 else None


def _nettoie(brut):
    t = _LIEN_TPL_RE.sub(lambda m: _texte_lien(m.group(1)), brut)
    return clean_wikitext(t)


def _texte_lien(args):
    parts = [p.strip() for p in _decoupe(args, "|")]
    for p in parts:
        m = re.match(r"^(?:texte|titre)\s*=\s*(.*)$", p, re.I)
        if m:
            return m.group(1)
    positionnels = [p for p in parts if "=" not in p]
    return positionnels[0] if positionnels else ""


def _parse_date(brut, annee):
    t = _DATE_TPL_RE.sub(lambda m: m.group(1).replace("|", " "), brut)
    date, _ = parse_date_prefix(clean_wikitext(t))
    if not date or not _date_valide(annee, date[1], date[0]):
        return None
    return "%04d-%02d-%02d" % (annee, date[1], date[0])


def extract_numeros_un(wikitext, annee):
    """[(YYYY-MM-DD, artiste, titre)] des tables qui ont date, artiste et titre, avant la section des albums.

    Une année peut être coupée en plusieurs tables ; la première date vue l'emporte."""
    album = _SECTION_ALBUM_RE.search(wikitext)
    if album:
        wikitext = wikitext[:album.start()]
    sortie = []
    vues = set()
    for table in parse_wikitable(wikitext):
        cols = _colonnes(table)
        if not cols:
            continue
        for ligne in table["lignes"]:
            if max(cols.values()) >= len(ligne):
                continue
            date = _parse_date(ligne[cols["date"]], annee)
            artiste = _nettoie(ligne[cols["artiste"]])
            titre = _nettoie(ligne[cols["titre"]])
            if date and artiste and titre and date not in vues:
                vues.add(date)
                sortie.append((date, artiste, titre))
    return sortie


def fetch_wikitext(client, annee):
    d = client.get(API_FR, [("action", "parse"), ("page", TITRE_PAGE % annee), ("prop", "wikitext"),
                            ("format", "json"), ("formatversion", "2"), ("redirects", "1")])
    if not d or "parse" not in d:
        return None
    return d["parse"].get("wikitext")


def write_json(chemin, data):
    chemin = os.path.expanduser(chemin)
    dossier = os.path.dirname(os.path.abspath(chemin))
    os.makedirs(dossier, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=dossier, suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(data, f, separators=(",", ":"), ensure_ascii=False, sort_keys=True)
        os.replace(tmp, chemin)
    except BaseException:
        if os.path.exists(tmp):
            os.remove(tmp)
        raise
    return chemin


def rapport(par_annee, manquantes):
    print(f"\npages manquantes : {len(manquantes)} {manquantes}", file=sys.stderr)
    for annee in sorted(par_annee):
        n = par_annee[annee]
        drapeau = "  <-- ANOMALIE" if n < SEMAINES_MIN else ""
        print(f"  {annee} : {n} semaines{drapeau}", file=sys.stderr)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--debut", type=int, default=1965)
    parser.add_argument("--fin", type=int, default=datetime.date.today().year)
    parser.add_argument("--cache", default="~/data/cetait-ici/cache/")
    parser.add_argument("--out", default=SORTIE_DEFAUT)
    parser.add_argument("--delai-min", type=float, default=5.0)
    parser.add_argument("--delai-max", type=float, default=10.0)
    parser.add_argument("--offline", action="store_true")
    args = parser.parse_args()

    client = Client(os.path.expanduser(args.cache), args.delai_min, args.delai_max, args.offline)
    musique = {}
    par_annee = {}
    manquantes = []
    for annee in range(args.debut, args.fin + 1):
        wikitext = fetch_wikitext(client, annee)
        if wikitext is None:
            manquantes.append(annee)
            print(f"{annee} : page absente", file=sys.stderr)
            continue
        entrees = extract_numeros_un(wikitext, annee)
        for date, artiste, titre in entrees:
            musique.setdefault(date, [artiste, titre])
        par_annee[annee] = len(entrees)
        print(f"{annee} : {len(entrees)} semaines", file=sys.stderr)

    sortie = write_json(args.out, musique)
    print(f"requêtes réseau : {client.nb_reseau}, cache : {client.nb_cache}", file=sys.stderr)
    rapport(par_annee, manquantes)
    print(f"écrit : {sortie} ({len(musique)} semaines)", file=sys.stderr)


if __name__ == "__main__":
    main()
