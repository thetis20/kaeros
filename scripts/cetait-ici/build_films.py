#!/usr/bin/python3
"""Construit films.json { "YYYY-MM-DD": [[score, "Titre", "Réalisateurs"], ...] } : grandes sorties françaises (wikidata + fr.wikipedia)."""
import argparse
import datetime
import json
import math
import os
import re
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from build_evenements import Client, fetch_stats  # noqa: E402

SORTIE_DEFAUT = "~/data/cetait-ici/out/films.json"
SPARQL = "https://query.wikidata.org/sparql"
API_WIKIDATA = "https://www.wikidata.org/w/api.php"
QID_FRANCE = "Q142"
DATE_RE = re.compile(r"^(\d{4}-\d{2}-\d{2})T")
TEMPS_RE = re.compile(r"^[+-](\d+)-(\d{2})-(\d{2})T")
SUFFIXE_FILM = re.compile(r"\s*\(film(?:,? \d{4})?\)$")

REQUETE = """SELECT ?film ?filmLabel ?frTitle ?sl ?date ?pays ?realLabel WHERE {
  ?film p:P577 ?st .
  ?st ps:P577 ?d0 .
  hint:Prior hint:rangeSafe true .
  FILTER("%(annee)d-01-01T00:00:00Z"^^xsd:dateTime <= ?d0 && ?d0 < "%(suivante)d-01-01T00:00:00Z"^^xsd:dateTime)
  ?st psv:P577 ?v .
  ?v wikibase:timePrecision 11 ; wikibase:timeValue ?date .
  ?film wdt:P31 wd:Q11424 ; wikibase:sitelinks ?sl .
  FILTER(?sl >= %(sitelinks_min)d)
  ?article schema:about ?film ; schema:isPartOf <https://fr.wikipedia.org/> ; schema:name ?frTitle .
  OPTIONAL { ?st pq:P291 ?pays }
  OPTIONAL { ?film rdfs:label ?filmLabel FILTER(LANG(?filmLabel) = "fr") }
  OPTIONAL { ?film wdt:P57 ?real . ?real rdfs:label ?realLabel FILTER(LANG(?realLabel) = "fr") }
}"""


def build_query(annee, sitelinks_min):
    return REQUETE % {"annee": annee, "suivante": annee + 1, "sitelinks_min": sitelinks_min}


def _valeur(binding, cle):
    return (binding.get(cle) or {}).get("value")


def _qid(uri):
    return uri.rsplit("/", 1)[-1] if uri else None


def parse_sparql_rows(data):
    """Une entrée par (film, date, pays) ; les réalisateurs des lignes multipliées sont fusionnés."""
    fusion = {}
    for b in ((data or {}).get("results") or {}).get("bindings", []):
        qid = _qid(_valeur(b, "film"))
        m = DATE_RE.match(_valeur(b, "date") or "")
        article = _valeur(b, "frTitle")
        if not qid or not m or not article:
            continue
        pays = _qid(_valeur(b, "pays"))
        cle = (qid, m.group(1), pays)
        ligne = fusion.setdefault(cle, {
            "qid": qid, "titre": SUFFIXE_FILM.sub("", _valeur(b, "filmLabel") or article), "article": article,
            "date": m.group(1), "pays_qid": pays, "realisateurs": [],
        })
        real = _valeur(b, "realLabel")
        if real and real not in ligne["realisateurs"]:
            ligne["realisateurs"].append(real)
    return list(fusion.values())


def group_releases(rows):
    """Une sortie par film : la plus ancienne en France, sinon la plus ancienne au monde."""
    par_film = {}
    for r in rows:
        par_film.setdefault(r["qid"], []).append(r)
    grouped = {}
    for qid, sorties in par_film.items():
        francaises = [r for r in sorties if r["pays_qid"] == QID_FRANCE]
        choix = min(francaises or sorties, key=lambda r: r["date"])
        grouped[qid] = {"titre": choix["titre"], "article": choix["article"],
                        "realisateurs": choix["realisateurs"], "date": choix["date"]}
    return grouped


def parse_release_claims(entity):
    """Sorties P577 d'une entité wikidata : [{"annee", "date" (jour précis ou None), "pays_qid"}]."""
    sorties = []
    for claim in (entity.get("claims") or {}).get("P577", []):
        if claim.get("rank") == "deprecated":
            continue
        valeur = ((claim.get("mainsnak") or {}).get("datavalue") or {}).get("value")
        if not isinstance(valeur, dict) or (valeur.get("precision") or 0) < 9:
            continue
        m = TEMPS_RE.match(valeur.get("time") or "")
        if not m or (valeur["time"][0] == "-"):
            continue
        annee, mois, jour = int(m.group(1)), int(m.group(2)), int(m.group(3))
        date = "%04d-%02d-%02d" % (annee, mois, jour) if valeur["precision"] >= 11 and mois and jour else None
        pays = None
        for q in (claim.get("qualifiers") or {}).get("P291", []):
            pays = ((q.get("datavalue") or {}).get("value") or {}).get("id") or pays
        sorties.append({"annee": annee, "date": date, "pays_qid": pays})
    return sorties


def _borne_haute(sortie):
    return datetime.date.fromisoformat(sortie["date"]) if sortie["date"] else datetime.date(sortie["annee"], 12, 31)


def choose_release(sorties):
    """(date choisie ou None, première sortie connue) ; la date est la plus ancienne en France, sinon au monde."""
    avec_jour = [s for s in sorties if s["date"]]
    francaises = [s for s in avec_jour if s["pays_qid"] == QID_FRANCE]
    choix = min(francaises or avec_jour, key=lambda s: s["date"], default=None)
    premiere = min((_borne_haute(s) for s in sorties), default=None)
    return (choix["date"] if choix else None), premiere


def refine_releases(grouped, claims, debut, fin):
    """Remplace la date par celle des déclarations complètes ; écarte reprises et films hors période."""
    affines = {}
    for qid, film in grouped.items():
        if qid not in claims:
            continue
        date, premiere = choose_release(claims[qid])
        if date is None:
            continue
        if premiere is not None and premiere + datetime.timedelta(days=365) < datetime.date.fromisoformat(date):
            continue
        if not debut <= int(date[:4]) <= fin:
            continue
        affines[qid] = dict(film, date=date)
    return affines


def fetch_claims(client, qids):
    """{qid: [sorties P577]} via wbgetentities (50 identifiants par requête)."""
    claims = {}
    qids = sorted(qids)
    for i in range(0, len(qids), 50):
        lot = qids[i:i + 50]
        d = client.get(API_WIKIDATA, [("action", "wbgetentities"), ("ids", "|".join(lot)),
                                       ("props", "claims"), ("format", "json")])
        for qid, ent in ((d or {}).get("entities") or {}).items():
            claims[qid] = parse_release_claims(ent)
        print(f"  déclarations : {min(i + 50, len(qids))}/{len(qids)} films", file=sys.stderr)
    return claims


def score_film(stats_titre, k):
    if not stats_titre:
        return 0.0
    return math.log10(1 + (stats_titre.get("views") or 0)) + k * math.log10(1 + (stats_titre.get("sitelinks") or 0))


def select_films(grouped, stats, k, seuil, max_par_an=None):
    """Films au-dessus du seuil ; max_par_an garde les mieux classés de chaque année, car les vues
    actuelles favorisent les films récents (une centaine par an passent le seuil après 2000)."""
    par_annee = {}
    for film in grouped.values():
        score = score_film(stats.get(film["article"]), k)
        if score < seuil:
            continue
        par_annee.setdefault(film["date"][:4], []).append((score, film))
    par_date = {}
    for films in par_annee.values():
        films.sort(key=lambda e: -e[0])
        for score, film in films[:max_par_an]:
            par_date.setdefault(film["date"], []).append(
                [round(score, 2), film["titre"], ", ".join(film["realisateurs"])])
    return {d: sorted(v, key=lambda e: -e[0]) for d, v in par_date.items()}


def collect_rows(client, annee, sitelinks_min):
    d = client.get(SPARQL, [("query", build_query(annee, sitelinks_min)), ("format", "json")])
    return None if d is None else parse_sparql_rows(d)


def rapport(grouped, stats, k, seuil, finaux, rows_par_annee):
    for annee in sorted(rows_par_annee):
        n_rows = rows_par_annee[annee]
        n_films = sum(1 for f in grouped.values() if f["date"].startswith(str(annee)))
        print(f"  {annee} : {n_rows} lignes, {n_films} films", file=sys.stderr)
    decennies = {}
    for date, films in finaux.items():
        decennies[int(date[:4]) // 10 * 10] = decennies.get(int(date[:4]) // 10 * 10, 0) + len(films)
    print(f"films gardés (seuil {seuil}) :", file=sys.stderr)
    for dec in sorted(decennies):
        print(f"  {dec}s : {decennies[dec]}", file=sys.stderr)
    scores = sorted(((score_film(stats.get(f["article"]), k), f["date"], f["titre"], ", ".join(f["realisateurs"]))
                    for f in grouped.values()), reverse=True)
    print("top 20 :", file=sys.stderr)
    for s, d, t, r in scores[:20]:
        print(f"  {s:5.2f} {d} {t} ({r})", file=sys.stderr)
    print("top 40 vs seuil :", file=sys.stderr)
    for s, d, t, r in scores[:40]:
        print(f"  {'+' if s >= seuil else '-'} {s:5.2f} {d} {t} ({r})", file=sys.stderr)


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


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--debut", type=int, default=1965)
    parser.add_argument("--fin", type=int, default=datetime.date.today().year)
    parser.add_argument("--cache", default="~/data/cetait-ici/cache/")
    parser.add_argument("--out", default=SORTIE_DEFAUT)
    parser.add_argument("--k", type=float, default=1.0)
    parser.add_argument("--seuil-films", type=float, default=4.6,
                        help="score minimal (log10 vues + k*log10 sitelinks) pour garder un film")
    parser.add_argument("--max-par-an", type=int, default=30,
                        help="nombre maximal de films gardés par année (les mieux classés)")
    parser.add_argument("--sitelinks-min", type=int, default=15)
    parser.add_argument("--delai-min", type=float, default=5.0)
    parser.add_argument("--delai-max", type=float, default=10.0)
    parser.add_argument("--offline", action="store_true")
    args = parser.parse_args()

    client = Client(os.path.expanduser(args.cache), args.delai_min, args.delai_max, args.offline)
    rows = []
    rows_par_annee = {}
    echecs = []
    for annee in range(args.debut, args.fin + 1):
        r = collect_rows(client, annee, args.sitelinks_min)
        if r is None:
            echecs.append(annee)
            print(f"{annee} : requête sans réponse", file=sys.stderr)
            continue
        rows.extend(r)
        rows_par_annee[annee] = len(r)
        print(f"{annee} : {len(r)} lignes", file=sys.stderr)

    grouped = group_releases(rows)
    stats = fetch_stats(client, {f["article"] for f in grouped.values()})
    candidats = {q: f for q, f in grouped.items() if score_film(stats.get(f["article"]), args.k) >= args.seuil_films}
    print(f"{len(candidats)}/{len(grouped)} films candidats au-dessus du seuil", file=sys.stderr)
    claims = fetch_claims(client, candidats)
    grouped = refine_releases(candidats, claims, args.debut, args.fin)
    print(f"{len(grouped)} films après contrôle des sorties (reprises et hors période écartées)", file=sys.stderr)
    finaux = select_films(grouped, stats, args.k, args.seuil_films, args.max_par_an)
    sortie = write_json(args.out, finaux)
    print(f"requêtes réseau : {client.nb_reseau}, cache : {client.nb_cache}", file=sys.stderr)
    if echecs:
        print(f"années en échec : {echecs}", file=sys.stderr)
    rapport(grouped, stats, args.k, args.seuil_films, finaux, rows_par_annee)
    print(f"écrit : {sortie}", file=sys.stderr)


if __name__ == "__main__":
    main()
