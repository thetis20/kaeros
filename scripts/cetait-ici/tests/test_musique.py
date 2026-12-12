import os
import sys
import unittest

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(ICI))

import build_musique as bm  # noqa: E402

WIKI_1965 = """== Classement ==
{| class="wikitable"
|-
! Semaine
! Sortie
! Artiste
! Titre
|-
| style="text-align:center"|1
|{{date-|8 janvier}}
| rowspan="2" style="text-align:center"|[[Sheila]]
|''[[Le Folklore américain]]''
|-
| style="text-align:center"|2
|{{date-|15 janvier}}
|''[[Le Folklore américain]]''
|-
| style="text-align:center"|3
|{{1er}} février
| rowspan="2" |[[Mireille Mathieu]]
|''[[Mon credo]]''
|}
"""

WIKI_1990 = """{| class="wikitable"
! Semaine !! Date !! Artiste !! Titre
|-
! 1
|{{date-|6 janvier}}
|rowspan="3"|[[Roch Voisine]]
|rowspan="3"|''[[Hélène (chanson de Roch Voisine)|Hélène]]''
|-
! 2
|{{date-|13 janvier}}
|-
! 3
|{{date-|20 janvier}}
|-
! 24
|{{date-|16 juin}}
|[[Lagaf']]
|''[[Bo le lavabo]]'' {{Lien brisé|id=x|texte=(WC Kiss)}}
|}
"""

WIKI_2015 = """{| class="wikitable"
! rowspan="2"| {{Abréviation discrète|№|Numéro}}
! rowspan="2"| Date
! colspan="3"| Ventes
! colspan="3"| Streaming
|-
! Artiste
! Titre
! Ventes
! Artiste
! Titre
! Écoutes
|-
| 1
| {{date-|4 janvier}}<ref name="a">{{Lien web|url=http://x.fr|titre=Top|site=x}}</ref>
| [[Mark Ronson]] featuring [[Bruno Mars]]
| ''[[Uptown Funk]]''<ref>{{Lien web|url=http://y.fr|titre=Y}}</ref> || 40 000
| [[Autre]]
| ''Streamé''
| 1 000 000
|-
| 2
| {{date-|11 janvier}}
| [[Mark Ronson]] featuring [[Bruno Mars]]
| ''[[Uptown Funk]]'' || 38 000
| [[Autre]]
| ''Streamé''
| 900 000
|}
"""

WIKI_2026 = """{| class="wikitable"
! {{N°maj}}
! Date
! Artiste
! Titre
! Réf
|-
|'''1'''
|2 janvier
| rowspan="2" |[[Disiz]] & [[Theodora (chanteuse)|Theodora]]
| rowspan="2" |''[[Titre X]]''
|<ref>{{Lien web|url=http://z.fr|titre=Z|site=z}}</ref>
|-
|'''2'''
|9 janvier
|<ref>{{Lien web|url=http://z.fr}}</ref>
|}
"""

WIKI_ALBUMS = """{| class="wikitable"
! Date !! Artiste !! Album
|-
| 1 janvier || [[Truc]] || ''[[Machin]]''
|}
""" + WIKI_1990


WIKI_COUPE = """== Classement des singles ==
{| class="wikitable"
! Semaine !! Date !! Artiste !! Titre
|-
| 1 || {{date-|2 janvier}} || [[A]] || ''[[T1]]''
|}
{| class="wikitable"
! Semaine !! Date !! Artiste !! Titre
|-
| 2 || {{date-|9 janvier}} || [[B]] || ''[[T2]]''
|}
== Classement des albums ==
{| class="wikitable"
! Semaine !! Date !! Artiste !! Titre
|-
| 1 || {{date-|2 janvier}} || [[C]] || ''[[Album]]''
|}
"""


class TestWikitable(unittest.TestCase):
    def test_rowspan_et_entetes(self):
        t = bm.parse_wikitable(WIKI_1965)[0]
        self.assertEqual([c for c in t["entetes"][0]], ["Semaine", "Sortie", "Artiste", "Titre"])
        self.assertEqual(len(t["lignes"]), 3)
        self.assertEqual(t["lignes"][1][2], "[[Sheila]]")
        self.assertEqual(t["lignes"][2][2], "[[Mireille Mathieu]]")

    def test_entete_dans_ligne_de_donnees(self):
        t = bm.parse_wikitable(WIKI_1990)[0]
        self.assertEqual(t["entetes"], [["Semaine", "Date", "Artiste", "Titre"]])
        self.assertEqual(t["lignes"][0][0], "1")
        self.assertEqual(t["lignes"][2][2], "[[Roch Voisine]]")

    def test_entete_sur_deux_lignes(self):
        t = bm.parse_wikitable(WIKI_2015)[0]
        self.assertEqual(len(t["entetes"]), 2)
        self.assertEqual(t["entetes"][1][1], "Date")
        self.assertEqual(t["entetes"][1][2], "Artiste")
        self.assertEqual(len(t["lignes"]), 2)
        self.assertEqual(t["lignes"][0][4], "40 000")

    def test_pipes_dans_les_modeles(self):
        cellules = bm._cellules_ligne("|{{date-|8 janvier}}||[[a|b]]")
        self.assertEqual([c["texte"] for c in cellules], ["{{date-|8 janvier}}", "[[a|b]]"])


class TestNumerosUn(unittest.TestCase):
    def test_1965(self):
        r = bm.extract_numeros_un(WIKI_1965, 1965)
        self.assertEqual(r[0], ("1965-01-08", "Sheila", "Le Folklore américain"))
        self.assertEqual(r[1], ("1965-01-15", "Sheila", "Le Folklore américain"))
        self.assertEqual(r[2], ("1965-02-01", "Mireille Mathieu", "Mon credo"))

    def test_1990(self):
        r = bm.extract_numeros_un(WIKI_1990, 1990)
        self.assertEqual(r[0], ("1990-01-06", "Roch Voisine", "Hélène"))
        self.assertEqual(r[2], ("1990-01-20", "Roch Voisine", "Hélène"))
        self.assertEqual(r[3], ("1990-06-16", "Lagaf'", "Bo le lavabo (WC Kiss)"))

    def test_2015_prend_les_ventes(self):
        r = bm.extract_numeros_un(WIKI_2015, 2015)
        self.assertEqual(r[0], ("2015-01-04", "Mark Ronson featuring Bruno Mars", "Uptown Funk"))
        self.assertEqual(len(r), 2)

    def test_2026(self):
        r = bm.extract_numeros_un(WIKI_2026, 2026)
        self.assertEqual(r[0], ("2026-01-02", "Disiz & Theodora", "Titre X"))
        self.assertEqual(r[1], ("2026-01-09", "Disiz & Theodora", "Titre X"))

    def test_ignore_table_sans_titre(self):
        r = bm.extract_numeros_un(WIKI_ALBUMS, 1990)
        self.assertEqual(r[0][0], "1990-01-06")

    def test_tables_coupees_et_section_albums(self):
        r = bm.extract_numeros_un(WIKI_COUPE, 2011)
        self.assertEqual(r, [("2011-01-02", "A", "T1"), ("2011-01-09", "B", "T2")])

    def test_date_invalide_ecartee(self):
        self.assertIsNone(bm._parse_date("31 février", 1990))
        self.assertEqual(bm._parse_date("1er aout", 1990), "1990-08-01")
        self.assertEqual(bm._parse_date("{{1er}} janvier", 1990), "1990-01-01")


if __name__ == "__main__":
    unittest.main()
