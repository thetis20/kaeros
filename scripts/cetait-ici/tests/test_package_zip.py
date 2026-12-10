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


if __name__ == "__main__":
    unittest.main()
