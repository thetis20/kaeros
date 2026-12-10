import json
import os
import sys
import unittest

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(ICI))

import build_films as bf  # noqa: E402


def fixture(nom):
    with open(os.path.join(ICI, "fixtures", nom), encoding="utf-8") as f:
        return json.load(f)


ROWS_1977 = bf.parse_sparql_rows(fixture("sparql-films-1977.json"))
ROWS_1978 = bf.parse_sparql_rows(fixture("sparql-films-1978.json"))


class TestParse(unittest.TestCase):
    def test_fusionne_les_doublons_et_les_realisateurs(self):
        rocky = [r for r in ROWS_1977 if r["qid"] == "Q1234"]
        self.assertEqual(len(rocky), 1)
        self.assertEqual(rocky[0]["realisateurs"], ["John G. Avildsen", "Sylvester Stallone"])
        self.assertEqual(rocky[0]["titre"], "Rocky")
        self.assertEqual(rocky[0]["article"], "Rocky (film)")

    def test_pays_et_date(self):
        sw = sorted((r["date"], r["pays_qid"]) for r in ROWS_1977 if r["qid"] == "Q17738")
        self.assertEqual(sw, [("1977-05-25", "Q30"), ("1977-10-19", "Q142")])

    def test_sans_pays_ni_realisateur_ni_libelle(self):
        r = next(r for r in ROWS_1977 if r["qid"] == "Q777")
        self.assertIsNone(r["pays_qid"])
        self.assertEqual(r["realisateurs"], [])
        self.assertEqual(r["titre"], "Film sans libellé")

    def test_reponse_vide(self):
        self.assertEqual(bf.parse_sparql_rows(None), [])
        self.assertEqual(bf.parse_sparql_rows({"results": {"bindings": []}}), [])

    def test_requete(self):
        q = bf.build_query(1977, 15)
        self.assertIn('"1977-01-01T00:00:00Z"', q)
        self.assertIn('"1978-01-01T00:00:00Z"', q)
        self.assertIn("?sl >= 15", q)


class TestGroup(unittest.TestCase):
    def test_date_francaise_preferee(self):
        g = bf.group_releases(ROWS_1977)
        self.assertEqual(g["Q17738"]["date"], "1977-10-19")
        self.assertEqual(g["Q17738"]["realisateurs"], ["George Lucas"])

    def test_sortie_francaise_l_annee_suivante(self):
        rows = ROWS_1977 + [{"qid": "Q18429", "titre": "Le Casanova de Fellini", "article": "Le Casanova de Fellini",
                             "date": "1978-02-02", "pays_qid": "Q142", "realisateurs": ["Federico Fellini"]}]
        g = bf.group_releases(rows)
        self.assertEqual(g["Q18429"]["date"], "1978-02-02")

    def test_repli_sur_la_plus_ancienne_du_monde(self):
        g = bf.group_releases(ROWS_1977 + ROWS_1978)
        self.assertEqual(g["Q18429"]["date"], "1977-04-21")
        self.assertEqual(g["Q777"]["date"], "1977-12-25")
        self.assertEqual(g["Q1001"]["date"], "1978-03-01")
        self.assertEqual(g["Q1000"]["date"], "1978-01-11")

    def test_plus_ancienne_sortie_francaise(self):
        rows = [{"qid": "Q1", "titre": "T", "article": "T", "date": "1990-05-01", "pays_qid": "Q142", "realisateurs": []},
                {"qid": "Q1", "titre": "T", "article": "T", "date": "1990-03-01", "pays_qid": "Q142", "realisateurs": []},
                {"qid": "Q1", "titre": "T", "article": "T", "date": "1989-01-01", "pays_qid": "Q30", "realisateurs": []}]
        self.assertEqual(bf.group_releases(rows)["Q1"]["date"], "1990-03-01")


class TestSelect(unittest.TestCase):
    GROUPED = {
        "Q1": {"titre": "Grand", "article": "Grand", "realisateurs": ["A", "B"], "date": "1977-10-19"},
        "Q2": {"titre": "Moyen", "article": "Moyen", "realisateurs": [], "date": "1977-10-19"},
        "Q3": {"titre": "Petit", "article": "Petit", "realisateurs": ["C"], "date": "1977-11-01"},
        "Q4": {"titre": "Inconnu", "article": "Inconnu", "realisateurs": [], "date": "1977-11-02"},
    }
    STATS = {"Grand": {"views": 99999, "sitelinks": 99}, "Moyen": {"views": 9999, "sitelinks": 99},
             "Petit": {"views": 10, "sitelinks": 15}}

    def test_score_et_tri(self):
        s = bf.select_films(self.GROUPED, self.STATS, 1.0, 5.0)
        self.assertEqual(sorted(s), ["1977-10-19"])
        self.assertEqual(s["1977-10-19"], [[7.0, "Grand", "A, B"], [6.0, "Moyen", ""]])

    def test_seuil_et_k(self):
        s = bf.select_films(self.GROUPED, self.STATS, 1.0, 0.1)
        self.assertEqual(sorted(s), ["1977-10-19", "1977-11-01"])
        self.assertEqual(s["1977-11-01"], [[round(1.04139 + 1.20412, 2), "Petit", "C"]])
        sans = bf.select_films(self.GROUPED, self.STATS, 0.0, 4.5)
        self.assertEqual([e[1] for e in sans["1977-10-19"]], ["Grand"])

    def test_max_par_an_garde_les_mieux_classes(self):
        grouped = dict(self.GROUPED, Q5={"titre": "Autre année", "article": "Petit", "realisateurs": [],
                                         "date": "1978-01-04"})
        s = bf.select_films(grouped, self.STATS, 1.0, 0.1, max_par_an=2)
        self.assertEqual(s["1977-10-19"], [[7.0, "Grand", "A, B"], [6.0, "Moyen", ""]])
        self.assertNotIn("1977-11-01", s)
        self.assertIn("1978-01-04", s)


CLAIMS = {q: bf.parse_release_claims(e) for q, e in fixture("wbgetentities-films.json")["entities"].items()}


def film(date="1977-01-01"):
    return {"titre": "T", "article": "T", "realisateurs": [], "date": date}


class TestClaims(unittest.TestCase):
    def test_parse(self):
        self.assertEqual(CLAIMS["Q1"], [{"annee": 1973, "date": "1973-12-01", "pays_qid": "Q30"},
                                        {"annee": 1977, "date": "1977-01-07", "pays_qid": "Q142"}])
        self.assertEqual(CLAIMS["Q4"][0], {"annee": 1939, "date": None, "pays_qid": "Q30"})
        self.assertEqual(CLAIMS["Q3"][1]["pays_qid"], None)

    def test_precision_inferieure_a_9_ignoree(self):
        self.assertEqual(bf.parse_release_claims({"claims": {"P577": [
            {"rank": "normal", "mainsnak": {"datavalue": {"value": {"time": "+1900-00-00T00:00:00Z", "precision": 7}}}}]}}), [])

    def test_choix_francais_prefere(self):
        date, premiere = bf.choose_release(CLAIMS["Q2"])
        self.assertEqual(date, "1977-10-19")
        self.assertEqual(str(premiere), "1977-05-25")

    def test_repli_monde(self):
        self.assertEqual(bf.choose_release(CLAIMS["Q3"])[0], "1977-03-01")

    def test_sans_jour_precis(self):
        self.assertIsNone(bf.choose_release(CLAIMS["Q6"])[0])


class TestRefine(unittest.TestCase):
    GROUPED = {q: film() for q in ["Q1", "Q2", "Q3", "Q4", "Q5", "Q6", "Q7"]}

    def test_reprise_et_film_ancien_ecartes(self):
        r = bf.refine_releases(self.GROUPED, CLAIMS, 1965, 2026)
        self.assertNotIn("Q1", r)
        self.assertNotIn("Q4", r)

    def test_dates_retenues(self):
        r = bf.refine_releases(self.GROUPED, CLAIMS, 1965, 2026)
        self.assertEqual({q: f["date"] for q, f in r.items()},
                         {"Q2": "1977-10-19", "Q3": "1977-03-01", "Q5": "1977-04-01"})

    def test_deprecie_ignore_et_sans_jour_ou_inconnu_ecartes(self):
        r = bf.refine_releases(self.GROUPED, CLAIMS, 1965, 2026)
        self.assertNotIn("Q6", r)
        self.assertNotIn("Q7", r)

    def test_hors_periode(self):
        r = bf.refine_releases({"Q2": film()}, CLAIMS, 1978, 1980)
        self.assertEqual(r, {})


if __name__ == "__main__":
    unittest.main()
