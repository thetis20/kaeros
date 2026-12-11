import io
import math
import os
import sys
import unittest

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(ICI))

import build_evenements as ev  # noqa: E402
import build_meteo as meteo  # noqa: E402


def fixture(nom):
    with open(os.path.join(ICI, "fixtures", nom), encoding="utf-8") as f:
        return f.read()


class TestNettoyage(unittest.TestCase):
    def test_liens_et_mise_en_forme(self):
        self.assertEqual(ev.clean_wikitext("[[a|b]] et [[c]] '''gras''' ''ital''"), "b et c gras ital")

    def test_refs_et_commentaires(self):
        brut = "Texte<ref>{{lien web |url=http://x}}</ref> fin<ref name=a/><!-- note -->."
        self.assertEqual(ev.clean_wikitext(brut), "Texte fin.")

    def test_modeles_simples(self):
        self.assertEqual(ev.clean_wikitext("signé le {{Date|1|juillet|1968}}"), "signé le 1 juillet 1968")
        self.assertEqual(ev.clean_wikitext("{{lang|en|Hello}} {{unknown|x}}monde"), "Hello monde")
        self.assertEqual(ev.clean_wikitext("[[Jean-Paul II|{{nobr|Jean-Paul {{II}}}}]]"), "Jean-Paul II")

    def test_fichiers_et_categories_ignores(self):
        self.assertEqual(ev.clean_wikitext("a [[Fichier:x.jpg|vignette]] b [[Catégorie:Y]]"), "a b")

    def test_liens_extraits(self):
        prepare = ev._prepare("[[Tour de Corse]] [[Paris#Histoire|Paris]] [[Fichier:a.jpg]] [[Tour de Corse]]")
        self.assertEqual(ev.extract_links(prepare), ["Tour de Corse", "Paris"])


class TestParseur(unittest.TestCase):
    def test_mai_1981(self):
        evts = ev.parse_month_wikitext(fixture("mai-1981.wiki"), 1981, 5)
        jour10 = [e for e in evts if e["date"] == "1981-05-10"]
        self.assertEqual(len(jour10), 1)
        self.assertIn("Élection de François Mitterrand", jour10[0]["texte"])
        self.assertIn("François Mitterrand", jour10[0]["liens"])
        self.assertTrue(all(e["date"].startswith("1981-05-") for e in evts))
        self.assertFalse(any("Rami Malek" in e["texte"] for e in evts))
        self.assertFalse(any("Suède" in e["texte"] for e in evts))
        self.assertFalse(any("14 mai 1981" in e["texte"] for e in evts))

    def test_deces(self):
        evts = ev.parse_month_wikitext(fixture("mai-1981.wiki"), 1981, 5)
        deces = [e for e in evts if e["type"] == "deces"]
        self.assertEqual([e["date"] for e in deces], ["1981-05-05", "1981-05-11", "1981-05-11", "1981-05-18"])
        marley = deces[1]
        self.assertEqual(marley["texte"], "Mort de Bob Marley, chanteur de reggae jamaïcain.")
        self.assertEqual(marley["liens"][0], "Bob Marley")
        self.assertEqual(deces[3]["texte"], "Mort de Juanita Cruz, matador espagnol.")
        self.assertTrue(all(e["type"] == "evenement" for e in evts if e["date"] == "1981-05-10"))

    def test_texte_deces_elision(self):
        self.assertEqual(ev.texte_deces("Albert Speer, architecte."), "Mort d’Albert Speer, architecte.")
        self.assertEqual(ev.texte_deces("Élisabeth II, reine (née en 1926)"), "Mort d’Élisabeth II, reine.")
        self.assertEqual(ev.texte_deces(""), "")

    def test_puces_imbriquees(self):
        evts = ev.parse_month_wikitext(fixture("mai-1981.wiki"), 1981, 5)
        jour26 = [e for e in evts if e["date"] == "1981-05-26"]
        self.assertEqual(len(jour26), 2)
        self.assertTrue(any("Spadolini" in e["texte"] for e in jour26))

    def test_plage_de_dates(self):
        evts = ev.parse_month_wikitext(fixture("mai-1981.wiki"), 1981, 5)
        self.assertTrue(any(e["date"] == "1981-05-17" and "avortement" in e["texte"] for e in evts))

    def test_premier_du_mois(self):
        evts = ev.parse_month_wikitext(fixture("janvier-1970.wiki"), 1970, 1)
        jour1 = [e for e in evts if e["date"] == "1970-01-01"]
        self.assertEqual(len(jour1), 3)
        self.assertIn("heure Unix", jour1[0]["texte"])
        self.assertNotIn("{{", jour1[1]["texte"])

    def test_lien_pipe_sur_la_date(self):
        evts = ev.parse_month_wikitext(fixture("janvier-1970.wiki"), 1970, 1)
        self.assertTrue(any(e["date"] == "1970-01-15" and "Biafra" in e["texte"] for e in evts))

    def test_titres_de_jours(self):
        evts = ev.parse_month_wikitext(fixture("mars-2005.wiki"), 2005, 3)
        self.assertEqual({e["date"] for e in evts}, {"2005-03-01", "2005-03-02"})
        self.assertTrue(len([e for e in evts if e["date"] == "2005-03-01"]) >= 3)

    def test_jour_invalide_ignore(self):
        wiki = "== Événements ==\n* {{date+|31 avril}} : impossible.\n* {{date+|30 avril}} : ok.\n"
        evts = ev.parse_month_wikitext(wiki, 1990, 4)
        self.assertEqual([e["date"] for e in evts], ["1990-04-30"])

    def test_page_annuelle(self):
        wiki = "== Janvier ==\n* {{date+|5 janvier}} : a.\n* {{date+|6 février}} : b.\n"
        evts = ev.parse_month_wikitext(wiki, 1966, 1, tout_le_texte=True)
        self.assertEqual([e["date"] for e in evts], ["1966-01-05"])

    def test_label_seul_et_sous_puces_autonomes(self):
        wiki = ("== [[12 juillet]] ==\n"
                "* [[Russie]] : déblocage de fonds du [[Fonds monétaire international|FMI]].\n"
                "* [[Sport]] : \n"
                "** la [[France]] bat le [[Brésil]] en finale de la {{16e}} [[coupe du monde de football 1998|coupe du monde]].\n"
                "** [[Formule 1]] : [[Grand Prix automobile de Grande-Bretagne 1998|Grand Prix de Grande-Bretagne]].\n")
        evts = ev.parse_month_wikitext(wiki, 1998, 7, tout_le_texte=True)
        textes = [e["texte"] for e in evts]
        self.assertEqual(len(evts), 3)
        self.assertFalse(any(t.startswith("Sport") for t in textes))
        self.assertIn("La France bat le Brésil en finale de la 16e coupe du monde.", textes)
        f1 = next(e for e in evts if e["texte"].startswith("Formule 1"))
        self.assertEqual(f1["liens"], ["Grand Prix automobile de Grande-Bretagne 1998"])

    def test_parent_qui_annonce_ses_sous_puces(self):
        wiki = ("== Dimanche {{date|9|septembre|2001}} ==\n"
                "* En Israël, deux attentats suicides palestiniens :\n"
                "** un attentat à la gare de Nahariya.\n"
                "** un attentat près de [[Netanya]].\n")
        evts = ev.parse_month_wikitext(wiki, 2001, 9, tout_le_texte=True)
        self.assertEqual([e["texte"] for e in evts], [
            "En Israël, deux attentats suicides palestiniens : un attentat à la gare de Nahariya ; "
            "un attentat près de Netanya."])
        self.assertEqual(evts[0]["liens"], ["Netanya"])

    def test_details_et_parasites_ecartes(self):
        wiki = ("== Samedi {{date|8|septembre|2001}} ==\n"
                "* À [[Durban]], la [[Conférence de Durban|{{3e|conférence}} mondiale contre le racisme]] s'achève.\n"
                "** Un accord minimal est finalement obtenu.\n"
                "* Pour un témoignage sur cette conférence, on peut lire : Joëlle Fiss.\n")
        evts = ev.parse_month_wikitext(wiki, 2001, 9, tout_le_texte=True)
        self.assertEqual([e["texte"] for e in evts],
                         ["À Durban, la 3e conférence mondiale contre le racisme s'achève."])

    def test_article_detaille_rattache_aux_puces(self):
        wiki = ("== Mardi {{date|11|septembre|2001}} ==\n"
                "=== Attentats du World Trade Center ===\n"
                "{{Article détaillé|Attentats du 11 septembre 2001}}\n"
                "* Deux Boeing 767 s'écrasent sur le [[World Trade Center]].\n"
                "=== Autre ===\n"
                "* Adoption de la [[Charte démocratique interaméricaine]].\n")
        evts = ev.parse_month_wikitext(wiki, 2001, 9, tout_le_texte=True)
        self.assertEqual(evts[0]["detail"], ["Attentats du 11 septembre 2001"])
        self.assertEqual(evts[0]["liens"], ["World Trade Center"])
        self.assertEqual(evts[1]["detail"], [])
        stats = {"Attentats du 11 septembre 2001": {"views": 999, "sitelinks": 0},
                 "World Trade Center": {"views": 9999, "sitelinks": 0}}
        self.assertAlmostEqual(ev.score_event(evts[0]["liens"], stats, detail=evts[0]["detail"]), 4.0)

    def test_prefixe_de_date(self):
        self.assertEqual(ev.parse_date_prefix("1er mai : fête"), ((1, 5), "fête"))
        self.assertEqual(ev.parse_date_prefix("17 - 18 mai : vote"), ((17, 5), "vote"))
        self.assertEqual(ev.parse_date_prefix("France : rien")[0], None)
        self.assertEqual(ev.parse_date_prefix("5 décembre 2026- : élection"), ((5, 12), "élection"))
        self.assertEqual(ev.parse_date_prefix("30 juillet - 6 aout : congrès"), ((30, 7), "congrès"))
        self.assertEqual(ev.parse_date_prefix("6 aout : congrès"), ((6, 8), "congrès"))


class TestLiensGeneriques(unittest.TestCase):
    def test_generiques(self):
        for titre in ["1981", "12", "Mai", "Mai 1981", "10 mai", "1er janvier", "1981 en France",
                      "Politique en France", "France", "Paris", "XXe siècle", "Années 1980", "Formule 1", "Sport"]:
            self.assertTrue(ev.is_generic_link(titre), titre)

    def test_specifiques(self):
        for titre in ["François Mitterrand", "Tour de Corse", "Bobby Sands", "Grand Prix automobile de Grande-Bretagne 1998"]:
            self.assertFalse(ev.is_generic_link(titre), titre)


class TestScore(unittest.TestCase):
    def test_max_et_formule(self):
        stats = {"A": {"views": 99, "sitelinks": 9}, "B": {"views": 9, "sitelinks": 0}}
        self.assertAlmostEqual(ev.score_event(["A", "B"], stats, 1.0), 2 + 1)
        self.assertAlmostEqual(ev.score_event(["A"], stats, 2.0), 2 + 2)

    def test_sans_lien_scorable(self):
        self.assertEqual(ev.score_event([], {}, 1.0), 0)

    def test_deces_score_de_la_personne_seulement(self):
        stats = {"Inconnu": {"views": 9, "sitelinks": 0}, "Chanteur": {"views": 99999, "sitelinks": 99}}
        self.assertAlmostEqual(ev.score_deces(["1945", "Inconnu", "Chanteur"], stats, 1.0), 1)

    def test_scorer_filtre_les_deces_sous_le_seuil(self):
        stats = {"Star": {"views": 999999, "sitelinks": 99}, "Inconnu": {"views": 9, "sitelinks": 0}}
        evenements = [
            {"date": "1981-05-11", "texte": "Mort de Star.", "liens": ["Star"], "type": "deces"},
            {"date": "1981-05-11", "texte": "Mort d’Inconnu.", "liens": ["Inconnu", "Star"], "type": "deces"},
            {"date": "1981-05-11", "texte": "Fait divers.", "liens": ["Inconnu"], "type": "evenement"},
        ]
        par_date = ev.scorer(evenements, stats, 1.0, seuil_deces=6.0)
        self.assertEqual([t for _, t in par_date["1981-05-11"]], ["Mort de Star.", "Fait divers."])
        self.assertEqual(ev.score_event(["France", "Inconnu"], {"France": {"views": 10**6, "sitelinks": 300}}), 0)


class TestOverrides(unittest.TestCase):
    def test_exclude_pin_add_puis_finalize(self):
        par_date = {"1981-05-10": [[5.0, "Élection de Mitterrand"], [6.0, "Match de foot"], [1.0, "Autre"]]}
        ev.apply_overrides(par_date, {
            "exclude": [{"date": "1981-05-10", "contains": "FOOT"}],
            "pin": [{"date": "1981-05-10", "contains": "autre", "score": 9}],
            "add": [{"date": "1981-05-11", "texte": "Ajout", "score": 2}],
        })
        sortie = ev.finalize(par_date)
        self.assertEqual(sortie["1981-05-10"], [[9, "Autre"], [5.0, "Élection de Mitterrand"]])
        self.assertEqual(sortie["1981-05-11"], [[2, "Ajout"]])

    def test_finalize_limite_et_arrondi(self):
        par_date = {"2000-01-01": [[i / 3, f"e{i}"] for i in range(12)]}
        sortie = ev.finalize(par_date)["2000-01-01"]
        self.assertEqual(len(sortie), 8)
        self.assertEqual(sortie[0], [round(11 / 3, 2), "e11"])


class TestMeteo(unittest.TestCase):
    CSV = (
        "date,thermo_c,tmin_c,tmin_heure,tmax_c,tmax_heure,resume\n"
        '1970-01-01,0.3,-3.1,,0.3,,"Frais, sec."\n'
        "1970-01-02,4.4,,,4.4,,Doux\n"
        '1970-01-02,5.0,1.0,,6.0,,Doux bis\n'
        "1970-01-05,1.0,0.0,,2.0,,Gris\n"
        "1970-01-06,1.0,0"
    )

    def test_parse(self):
        donnees, nb, doublons = meteo.parse_csv(io.StringIO(self.CSV))
        self.assertEqual(nb, 4)
        self.assertEqual(doublons, 1)
        self.assertEqual(donnees["1970-01-01"], [-3.1, 0.3, "Frais, sec."])
        self.assertEqual(donnees["1970-01-02"], [1.0, 6.0, "Doux bis"])
        self.assertNotIn("1970-01-06", donnees)

    def test_manquants(self):
        self.assertEqual(meteo.jours_manquants(["1970-01-01", "1970-01-04"]), ["1970-01-02", "1970-01-03"])

    def test_valeurs_vides_en_null(self):
        donnees, _, _ = meteo.parse_csv(io.StringIO("date,thermo_c,tmin_c,tmin_heure,tmax_c,tmax_heure,resume\n1970-01-02,4.4,,,,,Doux\n"))
        self.assertEqual(donnees["1970-01-02"], [None, None, "Doux"])

    def test_precipitations_si_la_colonne_existe(self):
        donnees, _, _ = meteo.parse_csv(io.StringIO(
            "date,thermo_c,tmin_c,tmin_heure,tmax_c,tmax_heure,resume,precip_mm,rafale_kmh,vent_moyen_kmh\n"
            "1965-01-01,6.4,4.0,,6.4,,Pluie,4.8,14.4,5.4\n"
            "1965-01-02,6.3,1.2,,6.3,,Sec,,36.0,9.0\n"))
        self.assertEqual(donnees["1965-01-01"], [4.0, 6.4, "Pluie", 4.8])
        self.assertEqual(donnees["1965-01-02"], [1.2, 6.3, "Sec", None])


if __name__ == "__main__":
    unittest.main()


class TestIndexCache(unittest.TestCase):
    def test_reutilise_les_reponses_en_cache_titre_par_titre(self):
        import json
        import tempfile
        with tempfile.TemporaryDirectory() as dossier:
            reponses = [
                {"query": {"normalized": [{"from": "bob Marley", "to": "Bob Marley"}],
                           "redirects": [{"from": "Marley", "to": "Bob Marley"}],
                           "pages": [{"title": "Bob Marley", "pageviews": {"a": 10, "b": None}},
                                     {"title": "Inconnu", "missing": True}]}},
                {"query": {"pages": [{"title": "Bob Marley", "pageprops": {"wikibase_item": "Q409"}}]}},
                {"entities": {"Q409": {"sitelinks": {"frwiki": {}, "enwiki": {}}}}},
            ]
            for i, d in enumerate(reponses):
                with open(os.path.join(dossier, f"{i}.json"), "w", encoding="utf-8") as f:
                    json.dump(d, f)
            client = ev.Client(dossier, 0, 0, offline=True)
            stats = ev.fetch_stats(client, ["Marley", "bob Marley", "Inconnu"], k_progress=False,
                                   index=ev.index_cache(dossier))
        self.assertEqual(stats, {"Marley": {"views": 10, "sitelinks": 2},
                                 "bob Marley": {"views": 10, "sitelinks": 2}})
