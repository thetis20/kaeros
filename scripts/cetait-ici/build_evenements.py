#!/usr/bin/python3
"""Construit evenements.json { "YYYY-MM-DD": [[score, "texte"], ...] } depuis l'API MediaWiki (fr.wikipedia + wikidata)."""
import argparse
import calendar
import datetime
import hashlib
import html
import json
import math
import os
import random
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

DOSSIER = os.path.dirname(os.path.abspath(__file__))
SORTIE_DEFAUT = "~/data/cetait-ici/out/evenements.json"
OVERRIDES_DEFAUT = os.path.join(DOSSIER, "overrides.json")
USER_AGENT = "cetait-ici-builder/0.1 (personal research script)"
API_FR = "https://fr.wikipedia.org/w/api.php"
API_WIKIDATA = "https://www.wikidata.org/w/api.php"

MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août",
        "septembre", "octobre", "novembre", "décembre"]
JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]
MAX_PAR_JOUR = 8
BONUS_DETAIL = 1.0

_MOIS_RE = "|".join(MOIS + ["aout"])
_JOUR_RE = r"(?:1er|\d{1,2})"

LIENS_GENERIQUES = {
    "France", "Allemagne", "Royaume-Uni", "États-Unis", "Italie", "Espagne", "Russie",
    "Union soviétique", "Union des républiques socialistes soviétiques", "Chine", "Japon", "Inde",
    "Canada", "Belgique", "Suisse", "Pays-Bas", "Portugal", "Grèce", "Turquie", "Pologne",
    "Autriche", "Suède", "Norvège", "Danemark", "Finlande", "Irlande", "Israël", "Égypte",
    "Algérie", "Maroc", "Tunisie", "Liban", "Syrie", "Irak", "Iran", "Arabie saoudite",
    "Brésil", "Argentine", "Mexique", "Cuba", "Australie", "Afrique du Sud", "Vietnam",
    "Corée du Sud", "Corée du Nord", "Pakistan", "Nigeria", "Europe", "Asie", "Afrique",
    "Amérique", "Paris", "Londres", "Berlin", "Moscou", "Rome", "Madrid", "New York",
    "Washington", "Pékin", "Tokyo", "Lyon", "Marseille", "Bruxelles", "Genève", "Jérusalem",
    "Angers", "Los Angeles", "Vienne (Autriche)", "Washington (district de Columbia)",
    "Royaume-Uni de Grande-Bretagne et d'Irlande du Nord", "Grande-Bretagne", "Allemagne de l'Ouest",
    "Allemagne de l'Est", "République fédérale d'Allemagne", "République démocratique allemande",
    "Seconde Guerre mondiale", "Premier ministre", "Président de la République française",
    "Sport", "Football", "Formule 1", "Cyclisme", "Tennis", "Rugby à XV", "Athlétisme",
    "Cinéma", "Musique", "Littérature", "Politique", "Économie", "Science", "Télévision",
}
_LIENS_GENERIQUES_NORM = {t.lower() for t in LIENS_GENERIQUES}
_GENERIQUE_RE = [
    re.compile(r"^\d{1,4}$"),
    re.compile(r"^\d{1,4} en ", re.I),
    re.compile(r" en France$", re.I),
    re.compile(r"^(?:%s)(?: \d{4})?$" % _MOIS_RE, re.I),
    re.compile(r"^%s (?:%s)$" % (_JOUR_RE, _MOIS_RE), re.I),
    re.compile(r"^(?:Années? \d|[IVXL]+(?:er|e) siècle$|[IVXL]+(?:er|e) millénaire$)", re.I),
    re.compile(r"^(?:Catégorie|Fichier|File|Image|Wikipédia|Aide|Portail|Modèle):", re.I),
]


def is_generic_link(titre):
    titre = titre.strip()
    if not titre or titre.lower() in _LIENS_GENERIQUES_NORM:
        return True
    return any(r.search(titre) for r in _GENERIQUE_RE)


def _split_args(inner):
    return [p.strip() for p in re.split(r"\|(?![^\[\]]*\]\])", inner)]


def _remplace_modele(m):
    parts = _split_args(m.group(1))
    nom = parts[0]
    lnom = nom.lower().rstrip("+").strip()
    args = [p for p in parts[1:] if p and "=" not in p]
    if lnom == "date" or lnom.startswith("date "):
        return " ".join(args)
    if lnom in ("lang", "langue"):
        return args[-1] if args else ""
    if lnom in ("nobr", "nowrap", "unité", "unité", "unit", "formatnum"):
        return " ".join(args)
    if re.match(r"^(?:1er|\d{1,2}) (?:%s)$" % _MOIS_RE, lnom):
        return nom
    if (re.match(r"^[ivxlc]+(?:e|er|re|ème)?$", lnom) or re.match(r"^\d+(?:e|er|re|ème|es|res)$", lnom)
            or lnom in ("1er", "1re", "ier", "ire")):
        return " ".join([nom] + args)
    return ""


def clean_templates(texte):
    for _ in range(12):
        nouveau = re.sub(r"\{\{([^{}]*)\}\}", _remplace_modele, texte)
        if nouveau == texte:
            break
        texte = nouveau
    return re.sub(r"\{\{|\}\}", "", texte)


_LIEN_RE = re.compile(r"\[\[([^\[\]|]+)(?:\|([^\[\]]*))?\]\]")
_NS_RE = re.compile(r"^(?:Fichier|File|Image|Catégorie|Category|Média|Media):", re.I)


def _prepare(brut):
    """Retire commentaires, refs, modèles et fichiers ; garde les liens [[...]]."""
    t = re.sub(r"<!--.*?-->", "", brut, flags=re.S)
    t = re.sub(r"<ref[^>/]*/>", "", t, flags=re.I)
    t = re.sub(r"<ref\b[^>]*>.*?</ref>", "", t, flags=re.S | re.I)
    t = re.sub(r"\[\[(?:Fichier|File|Image|Catégorie|Category):[^\]]*\]\]", "", t, flags=re.I)
    t = clean_templates(t)
    return t


def _liens_affiches(prepare):
    for m in _LIEN_RE.finditer(prepare):
        cible = m.group(1).split("#")[0].replace("_", " ").strip().lstrip(":").strip()
        if not cible or _NS_RE.match(cible):
            continue
        yield cible[0].upper() + cible[1:], (m.group(2) if m.group(2) is not None else m.group(1)).strip()


def extract_links(prepare, sauf_affiches=()):
    """Cibles des liens, sans doublon ; sauf_affiches écarte les liens dont le texte affiché y figure."""
    exclus = {a.lower() for a in sauf_affiches}
    liens = []
    for cible, affiche in _liens_affiches(prepare):
        if affiche.lower() in exclus:
            continue
        if cible not in liens:
            liens.append(cible)
    return liens


def _en_texte(prepare):
    t = _LIEN_RE.sub(lambda m: m.group(2) if m.group(2) is not None else m.group(1).split("#")[0], prepare)
    t = re.sub(r"<br\s*/?>", " ", t, flags=re.I)
    t = re.sub(r"<[^>]+>", "", t)
    t = re.sub(r"'{2,}", "", t)
    t = re.sub(r"\[https?://[^\s\]]+\s*([^\]]*)\]", r"\1", t)
    t = html.unescape(t).replace("\xa0", " ")
    return re.sub(r"\s+", " ", t).strip()


def clean_wikitext(brut):
    return _en_texte(_prepare(brut))


_DATE_RE = re.compile(
    r"^\s*(?:(?:%s)\s+)?(?P<j1>%s)(?:\s+(?P<m1>%s))?(?:\s+\d{4}-?)?"
    r"(?:\s*(?:-|–|—|à|et|au)\s*(?P<j2>%s)\s+(?P<m2>%s)(?:\s+\d{4}-?)?)?"
    r"(?=\s|[:,;.(]|$)" % ("|".join(JOURS), _JOUR_RE, _MOIS_RE, _JOUR_RE, _MOIS_RE),
    re.I,
)


def _jour(s):
    return 1 if s.lower() == "1er" else int(s)


def parse_date_prefix(texte):
    """Retourne ((jour, mois) ou None, reste du texte). Le jour/mois lus sont ceux de la première date."""
    m = _DATE_RE.match(texte)
    if not m:
        return None, texte
    mois = m.group("m1") or m.group("m2")
    if not mois:
        return None, texte
    jour = _jour(m.group("j1"))
    mois_num = MOIS.index(mois.lower().replace("aout", "août")) + 1
    reste = texte[m.end():].lstrip(" :,;.-–—")
    return (jour, mois_num), reste


_TITRE_RE = re.compile(r"^(={2,6})\s*(.*?)\s*=+\s*$")
_BULLET_RE = re.compile(r"^(\*+)\s*(.*)$")
_SECTION_EVT_RE = re.compile(r"^(?:[ée]v[ée]nements?|[ée]v[èe]nements?|actualités)", re.I)
_SECTION_DECES_RE = re.compile(r"^d[ée]c[èe]s\b", re.I)
_NAISSANCE_RE = re.compile(r"\s*\((?:°|né|née|n\.)[^()]*\)", re.I)


def _date_valide(annee, mois, jour):
    return 1 <= jour <= calendar.monthrange(annee, mois)[1]


def _type_section(nom, tout_le_texte):
    if _SECTION_DECES_RE.match(nom):
        return "deces"
    if _SECTION_EVT_RE.match(nom) or tout_le_texte:
        return "evenement"
    return None


def texte_deces(texte):
    t = _NAISSANCE_RE.sub("", texte).strip().rstrip(".").strip()
    if not t:
        return ""
    return f"Mort d’{t}." if t[0].upper() in "AEIOUYÀÂÉÈÊÎÔÛ" else f"Mort de {t}."


_ARTICLE_DETAILLE_RE = re.compile(r"\{\{\s*(?:Article (?:détaillé|principal)|Loupe)\s*\|([^{}|]+)", re.I)
_LABEL_RE = re.compile(r"^([^:]{1,40}?)\s*:\s*")
_PARASITE_RE = re.compile(
    r"^(?:pour (?:un témoignage|en savoir plus|plus de détails)|voir (?:aussi|l['’]article)|lire aussi|source)\b"
    r"|on peut lire\s*:", re.I)
_LONGUEUR_FUSION = 320


def _label(texte):
    """Préfixe court « Russie : », « Formule 1 : » d'un texte, ou None."""
    m = _LABEL_RE.match(texte)
    if not m or len(m.group(1).split()) > 4:
        return None
    return m.group(1)


def _majuscule(texte):
    return texte[:1].upper() + texte[1:]


def _fusionne(parent, enfants):
    """Parent long qui annonce ses sous-puces (« Deux attentats : ») : une seule entrée."""
    texte = parent["texte"].rstrip(" :")
    morceaux = []
    for e in enfants:
        morceau = e["texte"].rstrip(" .;")
        if len(texte) + sum(len(m) + 3 for m in morceaux) + len(morceau) > _LONGUEUR_FUSION:
            break
        morceaux.append(morceau)
    if morceaux:
        texte = texte + " : " + " ; ".join(morceaux) + "."
    liens = list(parent["liens"])
    for e in enfants:
        liens += [l for l in e["liens"] if l not in liens]
    return dict(parent, texte=texte, liens=liens)


def _regroupe(puces):
    """Applique les sous-puces à leur parent : parent vide ou simple label → sous-puces autonomes ;
    parent qui finit par « : » → fusion ; sinon les sous-puces ne sont que des détails, écartées."""
    sortie = []
    i = 0
    while i < len(puces):
        p = puces[i]
        i += 1
        if p["niveau"] > 1:
            sortie.append(p)
            continue
        enfants = []
        while i < len(puces) and puces[i]["niveau"] > 1:
            enfants.append(puces[i])
            i += 1
        texte = p["texte"].strip()
        label_seul = texte.endswith(":") and len(texte.rstrip(" :").split()) <= 4
        if not enfants:
            if texte and not label_seul:
                sortie.append(p)
        elif not texte or label_seul or p["type"] == "deces":
            if texte and not label_seul:
                sortie.append(p)
            sortie.extend(enfants)
        elif texte.endswith(":"):
            sortie.append(_fusionne(p, enfants))
        else:
            sortie.append(p)
            sortie.extend(e for e in enfants if e["date_propre"])
    return sortie


def parse_month_wikitext(wikitext, year, month, tout_le_texte=False):
    """Découpe une chronologie mensuelle en événements et décès datés.

    tout_le_texte=True ignore les sections (page annuelle) et ne garde que les puces datées du mois.
    """
    zone = "evenement" if tout_le_texte else None
    jour_titre = None
    jour_puce = None
    detail = []
    puces = []

    for ligne in wikitext.split("\n"):
        t = _TITRE_RE.match(ligne)
        if t:
            niveau, nom = len(t.group(1)), clean_wikitext(t.group(2))
            date, _ = parse_date_prefix(nom)
            jour_puce = None
            detail = []
            if date and date[1] == month:
                jour_titre = date[0]
                zone = zone or "evenement"
            elif date:
                jour_titre = None
            elif niveau == 2:
                jour_titre = None
                zone = _type_section(nom, tout_le_texte)
            continue
        if not zone:
            continue
        a = _ARTICLE_DETAILLE_RE.match(ligne.strip())
        if a:
            detail = [_majuscule(a.group(1).strip())]
            continue
        b = _BULLET_RE.match(ligne)
        if not b:
            continue
        niveau_puce, contenu = len(b.group(1)), b.group(2)
        prepare = _prepare(contenu)
        texte = _en_texte(prepare)
        date, reste = parse_date_prefix(texte)
        date_propre = False
        if niveau_puce == 1:
            jour_puce = None
            if date:
                if date[1] != month:
                    continue
                jour_puce = date[0]
                texte = reste
                date_propre = True
            elif jour_titre is not None:
                jour_puce = jour_titre
            else:
                continue
            jour_courant = jour_puce
        else:
            jour_courant = jour_puce if jour_puce is not None else jour_titre
            if jour_courant is None:
                continue
            if date and date[1] == month:
                jour_courant = date[0]
                texte = reste
                date_propre = True
        label = _label(texte) if zone == "evenement" else None
        liens = extract_links(prepare, sauf_affiches=[label] if label else ())
        puces.append({"niveau": niveau_puce, "jour": jour_courant, "texte": texte, "liens": liens,
                      "type": zone, "date_propre": date_propre,
                      "detail": list(detail) if zone == "evenement" else []})

    evenements = []
    vus = set()
    for p in _regroupe(puces):
        texte = p["texte"].strip()
        if p["type"] == "deces":
            texte = texte_deces(texte)
        if not texte or texte.endswith(":") or _PARASITE_RE.search(texte):
            continue
        if not _date_valide(year, month, p["jour"]):
            continue
        texte = _majuscule(texte)
        date = "%04d-%02d-%02d" % (year, month, p["jour"])
        if (date, texte) in vus:
            continue
        vus.add((date, texte))
        evenements.append({"date": date, "texte": texte, "liens": p["liens"], "type": p["type"],
                           "detail": p["detail"]})
    return evenements


def _score_lien(lien, stats, k):
    s = stats.get(lien)
    if not s:
        return 0.0
    return math.log10(1 + (s.get("views") or 0)) + k * math.log10(1 + (s.get("sitelinks") or 0))


def score_event(liens, stats, k=1.0, detail=()):
    """Meilleur lien ; le sujet d'un {{Article détaillé}} de la section compte avec BONUS_DETAIL."""
    meilleur = max((_score_lien(l, stats, k) for l in liens if not is_generic_link(l)), default=0.0)
    sujet = max((_score_lien(l, stats, k) + BONUS_DETAIL for l in detail), default=0.0)
    return max(meilleur, sujet)


def score_deces(liens, stats, k=1.0):
    personne = next((l for l in liens if not is_generic_link(l)), None)
    return _score_lien(personne, stats, k) if personne else 0.0


def scorer(evenements, stats, k=1.0, seuil_deces=0.0):
    """Retourne { date: [[score, texte], ...] } ; les décès sous seuil_deces sont écartés."""
    par_date = {}
    for e in evenements:
        if e.get("type") == "deces":
            score = score_deces(e["liens"], stats, k)
            if score < seuil_deces:
                continue
        else:
            score = score_event(e["liens"], stats, k, e.get("detail", ()))
        par_date.setdefault(e["date"], []).append([score, e["texte"]])
    return par_date


def apply_overrides(par_date, overrides):
    """par_date : { date: [[score, texte], ...] } (modifié sur place et retourné)."""
    for regle in overrides.get("exclude", []):
        motif = regle["contains"].lower()
        par_date[regle["date"]] = [e for e in par_date.get(regle["date"], []) if motif not in e[1].lower()]
    for regle in overrides.get("pin", []):
        motif = regle["contains"].lower()
        for e in par_date.get(regle["date"], []):
            if motif in e[1].lower():
                e[0] = regle["score"]
    for regle in overrides.get("add", []):
        par_date.setdefault(regle["date"], []).append([regle["score"], regle["texte"]])
    return par_date


def finalize(par_date):
    sortie = {}
    for date in sorted(par_date):
        tries = sorted(par_date[date], key=lambda e: -e[0])[:MAX_PAR_JOUR]
        if tries:
            sortie[date] = [[round(s, 2), t] for s, t in tries]
    return sortie


class Client:
    def __init__(self, cache, delai_min, delai_max, offline):
        self.cache = cache
        self.delai_min = delai_min
        self.delai_max = delai_max
        self.offline = offline
        self.nb_reseau = 0
        self.nb_cache = 0
        os.makedirs(cache, exist_ok=True)

    def chemin(self, url):
        return os.path.join(self.cache, hashlib.sha1(url.encode("utf-8")).hexdigest() + ".json")

    def get(self, base, params):
        url = base + "?" + urllib.parse.urlencode(params)
        chemin = self.chemin(url)
        if os.path.exists(chemin):
            self.nb_cache += 1
            with open(chemin, encoding="utf-8") as f:
                return json.load(f)
        if self.offline:
            return None
        donnees = self._telecharge(url)
        if donnees is None:
            return None
        tmp = chemin + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(donnees, f, ensure_ascii=False)
        os.replace(tmp, chemin)
        return donnees

    def _telecharge(self, url):
        for essai in range(6):
            time.sleep(random.uniform(self.delai_min, self.delai_max))
            self.nb_reseau += 1
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept-Encoding": "identity"})
            try:
                with urllib.request.urlopen(req, timeout=60) as r:
                    return json.loads(r.read().decode("utf-8"))
            except urllib.error.HTTPError as e:
                if e.code == 429 or e.code >= 500:
                    attente = int(e.headers.get("Retry-After", "0") or 0) if e.code == 429 else 0
                    time.sleep(max(attente, 15 * 2 ** essai))
                    continue
                print(f"HTTP {e.code} : {url}", file=sys.stderr)
                return None
            except (OSError, json.JSONDecodeError) as e:
                print(f"erreur réseau ({e}), nouvel essai", file=sys.stderr)
                time.sleep(15 * 2 ** essai)
        print(f"abandon : {url}", file=sys.stderr)
        return None


def fetch_wikitext(client, titre):
    d = client.get(API_FR, [("action", "parse"), ("page", titre), ("prop", "wikitext"), ("format", "json"),
                            ("formatversion", "2"), ("redirects", "1")])
    if not d or "parse" not in d:
        return None
    return d["parse"].get("wikitext")


def collect_events(client, annee, mois_num, manquantes):
    titre = f"{MOIS[mois_num - 1].capitalize()} {annee}"
    wikitext = fetch_wikitext(client, titre)
    if wikitext is not None:
        return parse_month_wikitext(wikitext, annee, mois_num)
    manquantes.append(titre)
    wikitext = fetch_wikitext(client, f"{annee} en France")
    if wikitext is None:
        return []
    return parse_month_wikitext(wikitext, annee, mois_num, tout_le_texte=True)


def _resolve(titre, normalises, redirections):
    titre = normalises.get(titre, titre)
    return redirections.get(titre, titre)


def index_cache(dossier):
    """Relit les réponses pageviews et wbgetentities en cache, titre par titre : un changement
    de la liste des liens change les lots de 50, donc les URL, sans rendre ces réponses inutiles."""
    index = {"renvois": {}, "pages": {}, "absents": set(), "sitelinks": {}}
    for nom in os.listdir(dossier):
        if not nom.endswith(".json"):
            continue
        try:
            with open(os.path.join(dossier, nom), encoding="utf-8") as f:
                d = json.load(f)
        except (OSError, ValueError):
            continue
        if not isinstance(d, dict):
            continue
        q = d.get("query")
        if isinstance(q, dict) and isinstance(q.get("pages"), list):
            for n in q.get("normalized", []) + q.get("redirects", []):
                index["renvois"][n["from"]] = n["to"]
            for p in q["pages"]:
                if p.get("missing"):
                    index["absents"].add(p.get("title"))
                    continue
                page = index["pages"].setdefault(p["title"], {"views": None, "qid": None})
                if "pageviews" in p:
                    page["views"] = sum(v or 0 for v in p["pageviews"].values())
                if p.get("pageprops", {}).get("wikibase_item"):
                    page["qid"] = p["pageprops"]["wikibase_item"]
        ents = d.get("entities")
        if isinstance(ents, dict):
            for qid, ent in ents.items():
                if isinstance(ent, dict) and "sitelinks" in ent:
                    index["sitelinks"][qid] = len(ent["sitelinks"] or {})
    index["pages"] = {t: p for t, p in index["pages"].items() if p["views"] is not None}
    return index


def _resolve_index(titre, renvois):
    for _ in range(3):
        if titre not in renvois:
            break
        titre = renvois[titre]
    return titre


def fetch_stats(client, titres, k_progress=True, index=None):
    """Retourne { titre: {"views": int, "sitelinks": int} } pour les titres connus de fr.wikipedia.

    index (voir index_cache) évite de redemander les titres et entités déjà connus."""
    titres = sorted(set(titres))
    infos = {}
    resolu = {}
    sitelinks = {}
    if index:
        reste = []
        for t in titres:
            final = _resolve_index(t, index["renvois"])
            if final in index["pages"]:
                resolu[t] = final
                infos[final] = index["pages"][final]
            elif final not in index["absents"]:
                reste.append(t)
        sitelinks.update(index["sitelinks"])
        print(f"  index du cache : {len(titres) - len(reste)}/{len(titres)} titres déjà connus", file=sys.stderr)
        titres = reste
    for i in range(0, len(titres), 50):
        lot = titres[i:i + 50]
        suite = {}
        pages = {}
        while True:
            params = [("action", "query"), ("prop", "pageviews|pageprops"), ("ppprop", "wikibase_item"),
                      ("titles", "|".join(lot)), ("redirects", "1"), ("format", "json"), ("formatversion", "2")]
            params += sorted(suite.items())
            d = client.get(API_FR, params)
            if not d or "query" not in d:
                break
            q = d["query"]
            normalises = {n["from"]: n["to"] for n in q.get("normalized", [])}
            redirections = {r["from"]: r["to"] for r in q.get("redirects", [])}
            for t in lot:
                resolu[t] = _resolve(t, normalises, redirections)
            for p in q.get("pages", []):
                if p.get("missing"):
                    continue
                cible = pages.setdefault(p["title"], {"views": 0, "qid": None})
                if "pageviews" in p:
                    cible["views"] = sum(v or 0 for v in p["pageviews"].values())
                if p.get("pageprops", {}).get("wikibase_item"):
                    cible["qid"] = p["pageprops"]["wikibase_item"]
            if "continue" not in d:
                break
            suite = {kk: vv for kk, vv in d["continue"].items() if kk != "continue"}
            suite["continue"] = d["continue"].get("continue", "")
        infos.update(pages)
        if k_progress:
            print(f"  wikipedia : {min(i + 50, len(titres))}/{len(titres)} titres", file=sys.stderr)

    qids = sorted({v["qid"] for v in infos.values() if v["qid"]} - set(sitelinks))
    for i in range(0, len(qids), 50):
        lot = qids[i:i + 50]
        d = client.get(API_WIKIDATA, [("action", "wbgetentities"), ("ids", "|".join(lot)),
                                       ("props", "sitelinks"), ("format", "json")])
        for qid, ent in ((d or {}).get("entities") or {}).items():
            sitelinks[qid] = len(ent.get("sitelinks") or {})
        if k_progress:
            print(f"  wikidata : {min(i + 50, len(qids))}/{len(qids)} entités", file=sys.stderr)

    stats = {}
    for original, final in resolu.items():
        info = infos.get(final)
        if info:
            stats[original] = {"views": info["views"], "sitelinks": sitelinks.get(info["qid"], 0) if info["qid"] else 0}
    return stats


def rapport(par_date, annees, finaux, manquantes, nb_evenements):
    print(f"\npages manquantes : {len(manquantes)} {manquantes[:20]}", file=sys.stderr)
    print(f"événements collectés : {nb_evenements}", file=sys.stderr)
    vides = {}
    for annee in annees:
        for mois in range(1, 13):
            for jour in range(1, calendar.monthrange(annee, mois)[1] + 1):
                date = "%04d-%02d-%02d" % (annee, mois, jour)
                decennie = annee // 10 * 10
                total, vide = vides.get(decennie, (0, 0))
                vides[decennie] = (total + 1, vide + (0 if finaux.get(date) else 1))
    for decennie in sorted(vides):
        total, vide = vides[decennie]
        print(f"  {decennie}s : {vide}/{total} jours sans événement", file=sys.stderr)
    tous = [(s, d, t) for d, evts in finaux.items() for s, t in evts]
    tous.sort(key=lambda x: -x[0])
    print("top 20 :", file=sys.stderr)
    for s, d, t in tous[:20]:
        print(f"  {s:5.2f} {d} {t[:110]}", file=sys.stderr)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--debut", type=int, default=1965)
    parser.add_argument("--fin", type=int, default=datetime.date.today().year)
    parser.add_argument("--mois", type=int, choices=range(1, 13), help="ne traiter que ce mois (1-12)")
    parser.add_argument("--cache", default="~/data/cetait-ici/cache/")
    parser.add_argument("--out", default=SORTIE_DEFAUT)
    parser.add_argument("--overrides", default=OVERRIDES_DEFAUT)
    parser.add_argument("--k", type=float, default=1.0)
    parser.add_argument("--seuil-deces", type=float, default=6.0,
                        help="score minimal de la personne pour garder un décès")
    parser.add_argument("--delai-min", type=float, default=5.0)
    parser.add_argument("--delai-max", type=float, default=10.0)
    parser.add_argument("--offline", action="store_true")
    args = parser.parse_args()

    client = Client(os.path.expanduser(args.cache), args.delai_min, args.delai_max, args.offline)
    annees = list(range(args.debut, args.fin + 1))
    mois_liste = [args.mois] if args.mois else list(range(1, 13))
    manquantes = []
    evenements = []
    for annee in annees:
        for mois in mois_liste:
            evts = collect_events(client, annee, mois, manquantes)
            evenements.extend(evts)
            print(f"{MOIS[mois - 1]} {annee} : {len(evts)} événements", file=sys.stderr)

    titres = {l for e in evenements for l in e["liens"] + e.get("detail", []) if not is_generic_link(l)}
    print(f"{len(titres)} liens distincts à scorer", file=sys.stderr)
    stats = fetch_stats(client, titres, index=index_cache(client.cache))

    deces = sorted(((score_deces(e["liens"], stats, args.k), e["date"], e["texte"])
                    for e in evenements if e.get("type") == "deces"), reverse=True)
    gardes = [d for d in deces if d[0] >= args.seuil_deces]
    print(f"décès : {len(gardes)}/{len(deces)} au-dessus du seuil {args.seuil_deces}", file=sys.stderr)
    for s, d, t in deces[:40]:
        print(f"  {'+' if s >= args.seuil_deces else '-'} {s:5.2f} {d} {t[:90]}", file=sys.stderr)
    par_date = scorer(evenements, stats, args.k, args.seuil_deces)

    if os.path.exists(args.overrides):
        with open(args.overrides, encoding="utf-8") as f:
            apply_overrides(par_date, json.load(f))

    finaux = finalize(par_date)
    args.out = os.path.expanduser(args.out)
    os.makedirs(os.path.dirname(args.out), exist_ok=True)
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(finaux, f, separators=(",", ":"), ensure_ascii=False, sort_keys=True)
    print(f"requêtes réseau : {client.nb_reseau}, cache : {client.nb_cache}", file=sys.stderr)
    rapport(par_date, annees, finaux, manquantes, len(evenements))
    print(f"écrit : {args.out}", file=sys.stderr)


if __name__ == "__main__":
    main()
