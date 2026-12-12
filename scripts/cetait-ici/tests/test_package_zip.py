import datetime
import json
import os
import sys
import tempfile
import unittest
import zipfile

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(ICI))

import package_zip as pz  # noqa: E402

NOW = datetime.datetime(2026, 12, 10, 8, 30, 5, tzinfo=datetime.timezone.utc)
METEO = {"2000-03-02": {"t": 1}, "1999-12-31": {"t": 2}, "2001-01-01": {"t": 3}}
EVTS = {"2000-05-01": [{"texte": "a"}], "1990-01-01": [], "2010-07-14": [{"texte": "b"}, {"texte": "c"}]}


class TestManifest(unittest.TestCase):
    def test_bornes_et_comptes(self):
        m = pz.build_manifest(METEO, EVTS, "Angers", NOW)
        self.assertEqual(m["format"], "kaeros-cetait-ici")
        self.assertEqual(m["version"], 1)
        self.assertEqual(m["generatedAt"], "2026-12-10T08:30:05Z")
        self.assertEqual(m["meteo"], {"ville": "Angers", "debut": "1999-12-31", "fin": "2001-01-01", "jours": 3})
        self.assertEqual(m["evenements"], {"debut": "2000-05-01", "fin": "2010-07-14", "jours": 2})

    def test_vide(self):
        m = pz.build_manifest({}, {}, "Angers", NOW)
        self.assertEqual(m["meteo"], {"ville": "Angers", "debut": None, "fin": None, "jours": 0})
        self.assertEqual(m["evenements"], {"debut": None, "fin": None, "jours": 0})


class TestValidation(unittest.TestCase):
    def test_refuse_liste(self):
        with self.assertRaises(ValueError):
            pz.valider([], "x")

    def test_refuse_cle_invalide(self):
        with self.assertRaises(ValueError):
            pz.valider({"2000-1-1": 1}, "x")


class TestZip(unittest.TestCase):
    def test_contenu_et_aller_retour(self):
        with tempfile.TemporaryDirectory() as d:
            out = os.path.join(d, "sous", "z.zip")
            manifest = pz.build_manifest(METEO, EVTS, "Angers", NOW)
            pz.write_zip(out, METEO, EVTS, manifest)
            with zipfile.ZipFile(out) as z:
                self.assertEqual(sorted(z.namelist()), ["evenements.json", "manifest.json", "meteo-angers.json"])
                self.assertTrue(all(i.compress_type == zipfile.ZIP_DEFLATED for i in z.infolist()))
                self.assertEqual(json.loads(z.read("meteo-angers.json")), METEO)
                self.assertEqual(json.loads(z.read("evenements.json")), EVTS)
                self.assertEqual(json.loads(z.read("manifest.json")), manifest)
            self.assertEqual(os.listdir(os.path.dirname(out)), ["z.zip"])


FILMS = {"1977-10-19": [[6.15, "La Guerre des étoiles", "George Lucas"]],
         "1977-04-01": [[6.16, "Rocky", "John G. Avildsen"], [5.5, "Autre", ""]],
         "1977-05-01": []}


class TestFilms(unittest.TestCase):
    def test_manifest_avec_films(self):
        m = pz.build_manifest(METEO, EVTS, "Angers", NOW, FILMS)
        self.assertEqual(m["films"], {"debut": "1977-04-01", "fin": "1977-10-19", "jours": 2, "films": 3})
        self.assertEqual(m["version"], 1)

    def test_manifest_sans_films(self):
        self.assertNotIn("films", pz.build_manifest(METEO, EVTS, "Angers", NOW))

    def test_zip_avec_films(self):
        with tempfile.TemporaryDirectory() as d:
            out = os.path.join(d, "z.zip")
            manifest = pz.build_manifest(METEO, EVTS, "Angers", NOW, FILMS)
            pz.write_zip(out, METEO, EVTS, manifest, FILMS)
            with zipfile.ZipFile(out) as z:
                self.assertEqual(sorted(z.namelist()),
                                 ["evenements.json", "films.json", "manifest.json", "meteo-angers.json"])
                self.assertEqual(json.loads(z.read("films.json")), FILMS)

    def test_zip_sans_films(self):
        with tempfile.TemporaryDirectory() as d:
            out = os.path.join(d, "z.zip")
            pz.write_zip(out, METEO, EVTS, pz.build_manifest(METEO, EVTS, "Angers", NOW))
            with zipfile.ZipFile(out) as z:
                self.assertNotIn("films.json", z.namelist())


MUSIQUE = {"1966-04-02": ["Mireille Mathieu", "Mon credo"],
           "1965-01-08": ["Sheila", "Le Folklore américain"],
           "1965-01-15": ["Sheila", "Le Folklore américain"]}


class TestMusique(unittest.TestCase):
    def test_manifest_avec_musique(self):
        m = pz.build_manifest(METEO, EVTS, "Angers", NOW, None, MUSIQUE)
        self.assertEqual(m["musique"], {"debut": "1965-01-08", "fin": "1966-04-02", "semaines": 3})
        self.assertEqual(m["version"], 1)

    def test_manifest_sans_musique(self):
        self.assertNotIn("musique", pz.build_manifest(METEO, EVTS, "Angers", NOW, FILMS))

    def test_zip_avec_musique(self):
        with tempfile.TemporaryDirectory() as d:
            out = os.path.join(d, "z.zip")
            manifest = pz.build_manifest(METEO, EVTS, "Angers", NOW, FILMS, MUSIQUE)
            pz.write_zip(out, METEO, EVTS, manifest, FILMS, MUSIQUE)
            with zipfile.ZipFile(out) as z:
                self.assertEqual(sorted(z.namelist()), ["evenements.json", "films.json", "manifest.json",
                                                        "meteo-angers.json", "musique.json"])
                self.assertEqual(json.loads(z.read("musique.json")), MUSIQUE)

    def test_zip_sans_musique(self):
        with tempfile.TemporaryDirectory() as d:
            out = os.path.join(d, "z.zip")
            pz.write_zip(out, METEO, EVTS, pz.build_manifest(METEO, EVTS, "Angers", NOW), FILMS)
            with zipfile.ZipFile(out) as z:
                self.assertNotIn("musique.json", z.namelist())


if __name__ == "__main__":
    unittest.main()
