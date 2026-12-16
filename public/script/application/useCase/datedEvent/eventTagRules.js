const {normalizeText} = require('./listing.js');

const NOT_A_COUNT = '(?!\\d|un |une |deux |trois |quatre |cinq |six |sept |huit |neuf |dix |plusieurs |quelques |des |les |ses |ces |son |sa |leur |ce |cette |au moins|plus |moins |pas moins |environ|pres |milliers |centaines |dizaines |nombreux |personnes |civils |soldats |militaires |victimes )';
const DEATH_NOUN = '(?<!attentat-|attentats-|attaque-|attaques-|bombe-|(?<![a-z])a |peine de |temps )(?:mort|deces|obseques|funerailles|assassinat|suicide)';
const NAMED_PERSON = `(?:de la |de l'|de |du |d'|des )${NOT_A_COUNT}[a-z]+`;

/**
 * Rules run on normalised text (lowercase, no accents) and match whole words.
 * `any` patterns are regular expression sources; `unless` cancels the tag.
 * Precision comes first: a tag is better missing than wrong.
 */
const RULES = [
    {
        tag: 'Sport',
        any: [
            'jeux olympiques', 'jeux paralympiques', 'jeux asiatiques', 'jeux du commonwealth', 'jeux mediterraneens',
            'championnats? (?:du monde|d\'europe|de france|olympique|d\'afrique|d\'asie)',
            'championnats? (?:de )?(?:football|rugby|tennis|natation|athletisme|cyclisme|judo|escrime|ski|hockey|handball|volley|basket|gymnastique|patinage|boxe|golf|biathlon|aviron|lutte|badminton|karate)',
            'coupe (?:du monde|d\'europe|des nations|d\'afrique|de france|davis|ryder|america|des confederations|de la ligue|intercontinentale|des clubs champions)',
            'ligue des champions', 'ligue europa', 'coupe uefa', 'coupe des coupes', 'copa america', 'euro \\d{4}', 'euro de football',
            'tour de france', 'tour d\'italie', 'tour d\'espagne', 'paris-roubaix', 'milan-san remo', 'liege-bastogne',
            'roland-garros', 'roland garros', 'wimbledon', 'us open', 'open d\'australie', 'tournoi des (?:cinq|six) nations',
            'formule 1', 'formule un', 'grand prix (?:de|du|d\'|automobile|moto|des)(?! roman| l\'academie)', 'rallyes?', 'paris-dakar', '24 heures du mans', '500 miles d\'indianapolis', 'moto gp', 'motogp', 'sport automobile',
            'football', 'footballeurs?', 'rugby', 'tennis', 'tennisman', 'basket-?ball', 'handball', 'volley-?ball', 'cyclisme', 'cyclistes?', 'athletisme', 'natation', 'nageur', 'patinage', 'hockey sur glace', 'ski alpin', 'ski de fond', 'saut a ski', 'biathlon', 'escrime', 'judo', 'boxe', 'boxeur', 'marathon', 'triathlon', 'baseball', 'nba', 'nfl', 'super bowl', 'fifa', 'uefa', 'cio', 'regates?', 'nascar', 'sprint cup', 'championnats? sportifs', 'indycar', 'jeux equestres', 'course (?:cycliste|automobile|hippique)', 'vendee globe', 'route du rhum', 'america\'s cup',
            'medailles? (?:d\'or|d\'argent|de bronze|olympique)', 'champion(?:ne)? (?:du monde|olympique|d\'europe|de france)',
            'match (?:de|du|entre|aller|retour|amical|international)', 'finale de la coupe', 'finale du championnat',
        ],
        unless: [],
    },
    {
        tag: 'Politique',
        any: [
            'elections?', 'electeurs?', 'scrutin', 'legislatives?', 'presidentielles?', 'municipales', 'regionales', 'cantonales', 'europeennes', 'senatoriales',
            'referendum', 'plebiscite', 'urnes', 'candidats?', 'investiture', 'reelu', 'reelue', 'est elu', 'est elue', 'sont elus',
            'gouvernement', 'premier ministre', 'chancelier', 'ministres?', 'remaniement', 'cohabitation', 'motion de censure', 'vote de confiance',
            'president de la republique', 'presidence', 'president (?:americain|francais|russe|du conseil|de l\'assemblee|du senat)', 'vice-president',
            'assemblee nationale', 'senat', 'parlement', 'deputes?', 'senateurs?', 'congres', 'chambre des (?:representants|communes|lords)', 'knesset', 'bundestag', 'conseil des ministres', 'conseil constitutionnel',
            'coup d\'etat', 'putsch', 'demissionne', 'demission', 'abdication', 'destitution', 'impeachment', 'constitution', 'constitutionnelle',
            'parti (?:socialiste|communiste|travailliste|conservateur|republicain|democrate|nationaliste|populaire|liberal|national)', 'ump', 'rpr', 'udf', 'front national', 'rassemblement national',
            'sommet (?:de|du|des|d\')', 'g7', 'g8', 'g20', 'onu', 'nations unies', 'otan', 'union europeenne', 'conseil europeen', 'traite (?:de|du|d\'|entre|sur)', 'accord de paix', 'diplomat\\w*', 'ambassad\\w*',
            'prix nobel de la paix', 'projet de loi', 'loi (?:sur|relative|constitutionnelle|organique|martiale|de finances)', 'manifestations? (?:contre|pour|anti\\w*)', 'manifestants', 'visite (?:du|de la|de) (?:president|presidente|premier ministre)', 'conference internationale', 'negociations', 'independance', 'visite officielle', 'visite d\'etat', 'chef de l\'etat', 'chef d\'etat', 'chef du gouvernement', 'secretaire general',
        ],
        unless: ['congres international', 'sommet (?:de|du) (?:l\'everest|mont)', 'miss (?:france|univers|monde|europe)'],
    },
    {
        tag: 'Cinéma',
        any: [
            'films?', 'cinema', 'cinematographique', 'festival de cannes', 'festival du film', 'mostra de venise', 'berlinale', 'palme d\'or', 'oscars', 'oscar (?:du|de la|de l\'|pour|d\')', 'cesars?', 'golden globes?', 'lion d\'or', 'ours d\'or', 'realisateurs?', 'realisatrice', 'cineaste', 'acteurs?', 'actrices?', 'comediens?', 'comedienne', 'hollywood', 'dessin anime', 'sortie en salles',
        ],
        unless: [],
    },
    {
        tag: 'Musique',
        any: [
            'albums?', 'chanteu(?:r|se)', 'chansons?', 'concerts?', 'single', 'groupe de (?:rock|pop|rap|musique|hard rock|punk|metal|reggae|jazz)', 'rockeur', 'musiciens?', 'musicienne', 'compositeurs?', 'compositrice', 'chef d\'orchestre', 'pianiste', 'guitariste', 'violoniste', 'violoncelliste', 'saxophoniste', 'trompettiste', 'batteur', 'rappeu(?:r|se)', 'dj',
            'eurovision', 'woodstock', 'victoires de la musique', 'grammy awards?', 'brit awards', 'disque d\'(?:or|argent|platine|diamant)', 'opera', 'orchestre (?:symphonique|philharmonique|national|de)', 'symphonie', 'festival (?:de musique|de jazz|des vieilles charrues|de rock)', 'beatles', 'rolling stones', 'musique',
        ],
        unless: [],
    },
    {
        tag: 'Culture',
        any: [
            'prix goncourt', 'prix renaudot', 'prix femina', 'prix medicis', 'prix interallie', 'prix pulitzer', 'booker prize', 'prix nobel de litterature',
            'romancier', 'romanciere', 'ecrivain', 'ecrivaine', 'poete', 'poetesse', 'dramaturge', 'romans', '(?:un|le|son|nouveau|premier|dernier|ce) roman', 'grand prix du roman', 'bande dessinee', 'dessinateur', 'dessinatrice', 'peintre', 'sculpteur', 'sculptrice', 'photographe', 'architecte', 'danseur', 'danseuse', 'choregraphe', 'metteur en scene',
            'exposition', 'musees?', 'centre pompidou', 'theatre', 'comedie-francaise', 'academie francaise', 'bibliotheque nationale', 'patrimoine mondial', 'litterature', 'litteraire',
            'fete de la musique', 'journees du patrimoine', 'jeu televise', 'festival d\'avignon', 'feuilleton', 'serie televisee', 'jeux? videos?', 'miss france', 'miss univers', 'miss monde',
        ],
        unless: [],
    },
    {
        tag: 'Économie',
        any: [
            'bourse', 'bourses', 'cac 40', 'dow jones', 'nasdaq', 'wall street', 'krach', 'inflation', 'deflation', 'recession', 'chomage', 'faillite', 'banqueroute', 'banque (?:centrale|mondiale|de france|europeenne)', 'bce', 'fmi', 'fonds monetaire', 'omc', 'ocde', 'opa', 'fusion (?:de|entre|des) (?:les )?(?:banques|groupes|societes|entreprises|compagnies)', 'privatisation', 'nationalisation', 'licenciements?', 'plan social', 'deficit (?:public|budgetaire|commercial|de l\'etat|de la securite sociale|du budget|courant)', 'dette (?:publique|souveraine)', 'croissance economique', 'pib', 'budget', 'impots?', 'taxe', 'tva', 'smic', 'monnaie unique', 'zone euro', 'passage a l\'euro', 'devaluation', 'devalue', 'prix du petrole', 'baril', 'choc petrolier', 'opep', 'matieres premieres', 'marche (?:commun|unique|financier|boursier|noir|des changes)', 'pdg', 'libre[- ]echange', 'embargo', 'droits de douane', 'exportations?', 'importations?', 'actionnaires?',
        ],
        unless: [],
    },
    {
        tag: 'Sciences',
        any: [
            'prix nobel de (?:physique|chimie|medecine|physiologie)', 'medaille fields', 'decouverte (?:de|des|d\') (?:nouvelles? |la |l\')?(?:planetes?|exoplanetes?|etoiles?|satellites?|particules?|boson|fossiles?|genes?|vaccin|virus|molecules?|elements?|especes?|comete)', 'scientifiques?', 'chercheurs?', 'physicien', 'chimiste', 'biologiste', 'astronome', 'mathematicien', 'astrophysicien', 'genetique', 'genome', 'adn', 'clonage', 'vaccin', 'vaccination', 'greffe', 'transplantation', 'antibiotique',
            'satellite', 'fusee', 'sonde (?:spatiale|americaine|europeenne|japonaise|chinoise|russe|sovietique)', 'sonde (?:voyager|rosetta|cassini|stardust|messenger|galileo|pioneer|viking|mars)', 'spatiale?', 'astronautes?', 'cosmonautes?', 'station spatiale', 'apollo \\d+', 'soyouz', 'ariane(?: \\d)?', 'nasa', 'telescope', 'comete', 'eclipse', 'asteroide', 'supernova', 'trou noir',
            'collisionneur', 'cern', 'boson', 'onde gravitationnelle', 'ligo', 'archeolog\\w+', 'planete rouge', 'astronomie', 'intelligence artificielle', 'premier ordinateur', 'premier vol (?:habite|spatial|de la navette)',
        ],
        unless: [],
    },
    {
        tag: 'Justice',
        any: [
            'proces', 'tribunal', 'tribunaux', 'cour d\'assises', 'cour de cassation', 'cour d\'appel', '(?<!president de la )cour supreme', 'cour penale internationale', 'cour europeenne des droits', 'cour internationale de justice', 'cour des comptes', 'verdict', 'acquitte', 'acquittement', 'relaxe', 'mis en examen', 'inculpe', 'inculpation', 'mise en examen', 'garde a vue', 'juge d\'instruction', 'juges?(?! (?:la|le|les|l\'|que|qu\'|ces|cette|ce) )', 'magistrat', 'procureur', 'avocat', 'perpetuite', 'reclusion', 'condamn(?:e|ee|es|ees)? a (?:\\d|une|un|la |de la|mort|perpetuite|dix|vingt|trente|quinze|douze|huit|six|cinq|trois|deux|quatre|sept|neuf)', 'condamnation a', 'condamne pour', 'extradition', 'extrade', 'gracie', 'grace presidentielle', 'amnistie', 'peine de mort', 'jugement', 'jugee?', 'plainte', 'enquete judiciaire', '(?<!de la )justice', 'prison', 'emprisonn\\w+', 'liberte conditionnelle', 'detenu', 'est arrete', 'sont arretes', 'arretee?s?', 'arrestations?', 'corruption', 'fraude', 'detournement (?:de fonds|d\'argent|de biens)',
        ],
        unless: ['arrete (?:royal|ministeriel|prefectoral|municipal)'],
    },
    {
        tag: 'Conflit',
        any: [
            'guerres?', 'bataille', 'attentats?', 'attaques?(?! cardiaque| informatique| cerebrale)', 'bombardements?', 'bombarde', 'bombardent', 'invasion', 'envahit', 'offensive', 'armistice', 'cessez-le-feu', 'massacres?', 'genocide', 'prise d\'otages', 'otages?', 'terroristes?', 'terrorisme', 'missiles?', 'soldats?', 'troupes', 'guerilla', 'rebelles?', 'insurrection', 'insurges?', 'rebellion', 'conflit', 'affrontements?', 'combats', 'hostilites', 'frappes? (?:aerienne|aeriennes|israelienne|americaine)', 'fusillade', 'kamikaze', 'bombes?(?! d\'hiroshima| de nagasaki)', 'explosifs?', 'drones?', 'incursions?', 'hamas', 'hezbollah', 'al-qaida', 'al qaida', 'daech', 'etat islamique', 'talibans?', 'boko haram', 'eta', 'l\'ira', 'farc', 'intifada', 'blocus', 'occupation (?:de|du|des|militaire|israelienne|allemande|nazie|sovietique|americaine|irakienne)', 'resistants?', 'mutinerie', 'emeutes?', 'repression', 'junte', 'embuscade', 'commando', 'raids? (?:aeriens?|meurtriers?)', 'houthis', 'shebab', 'pkk', 'jihadistes?', 'djihadistes?', 'sabotage', '(?:operation|intervention|base|regime|coup) militaire',
        ],
        unless: [],
    },
    {
        tag: 'Catastrophe',
        any: [
            'seisme', 'tremblement de terre', 'tsunami', 'ouragan', 'typhon', 'cyclone', 'tornade', 'tempete', 'inondations?', 'crues?', 'eruption', 'volcan', 'incendies?', 'feux de foret', 'glissement de terrain', 'avalanche', 'canicule', 'secheresse', 'famine', 'epidemie', 'catastrophes?', 'naufrage', 'sombre', 'chavire', 'coup de grisou', 'maree noire', 'explosions?', 'intemperies', 'pluies torrentielles', 'grele', 'rupture (?:de|du|des) barrages?', 'pollution',
            'accident du vol', 'accident (?:d\'un|du) (?:avion|train|car|autocar|bus|bateau|ferry|helicoptere)',
            'accident (?:d\'avion|aerien|ferroviaire|de train|nucleaire|minier|industriel|de car|d\'autocar|de metro|de bus|de bateau|de ferry|d\'helicoptere|de chemin de fer|de la navette|de centrale|de telepherique)',
            'effondrement d\'(?:un|une) (?:pont|immeuble|batiment|mine|toit|tribune|barrage|viaduc|tunnel|galerie|passerelle|plafond|mur|terril|falaise)', 'effondrement (?:du|de la) (?:pont|barrage|toit|viaduc|tunnel|plafond|tribune|immeuble|batiment)',
            'crash(?! boursier)', 's\'ecrase', 'ecrasement', 'collision', 'deraillement', 'tchernobyl', 'fukushima', 'bhopal', 'navette (?:spatiale )?(?:columbia|challenger)',
        ],
        unless: ['attentats?', 'attaques?(?! cardiaque)', 'kamikaze', 'missiles?', 'roquettes?', 'obus', 'terroristes?', 'bombes?(?! d\'hiroshima| de nagasaki)'],
    },
    {
        tag: 'Décès',
        any: [
            `${DEATH_NOUN} ${NAMED_PERSON}`,
            `(?:la|sa) mort ${NAMED_PERSON}`,
            '(?<!ans |enfant |fillette |garcon |bebe |personne |femme |homme |ouvrier |touriste |adolescent |adolescente |jeune |policier |soldat |detenu |prisonnier |migrant |passant |automobiliste |motard |randonneur )meurt', 'decede', 'decedee', 'est decede', 'est decedee', 's\'eteint', 'est assassine', 'est assassinee', 'se suicide',
            '(?<!un |une |le |la |l\')(?:est mort|est morte)',
        ],
        unless: ['\\bmort(?:s)? (?:de|du|d\') (?:faim|rire|froid|peur|soif|fatigue|chaleur)', '\\bpeine de mort'],
    },
];

const compile = (patterns) => new RegExp(`(?<![a-z0-9])(?:${patterns.join('|')})(?![a-z0-9])`);

const COMPILED = RULES.map(({tag, any, unless}) => ({
    tag,
    matcher: compile(any),
    cancel: unless.length > 0 ? compile(unless) : null,
}));

/**
 * @param {string} text
 * @returns {string[]} tag names, empty when no rule matches
 */
function tagsForText(text) {
    const normalized = normalizeText(text);
    return COMPILED
        .filter(({matcher, cancel}) => matcher.test(normalized) && !(cancel && cancel.test(normalized)))
        .map(({tag}) => tag);
}

/**
 * @param {string} text
 * @returns {{tag: string, match: string}[]} the matched fragment of each applied tag
 */
function explainText(text) {
    const normalized = normalizeText(text);
    return COMPILED
        .map(({tag, matcher, cancel}) => ({tag, match: matcher.exec(normalized), cancelled: cancel && cancel.test(normalized)}))
        .filter(({match, cancelled}) => match && !cancelled)
        .map(({tag, match}) => ({tag, match: match[0]}));
}

module.exports = {tagsForText, explainText, RULES};
