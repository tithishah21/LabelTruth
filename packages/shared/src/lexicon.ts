// Ingredient knowledge base used by the deterministic analyzer.
//
// Each entry can be found by its aliases (matched on whole words) and, for
// additives, by its E / INS code ("E211", "INS 211", "Preservative (211)").
// Add new ingredients here: the analyzer, scoring and tests pick them up.

export type LexiconCategory = "additive" | "hidden-sugar" | "allergen" | "ultra-processed";
export type LexiconSeverity = "low" | "medium" | "high";

export interface LexiconEntry {
  id: string;
  name: string;
  aliases: string[];
  /** E / INS numbers without prefix, lowercase: "211", "150d", "471". */
  codes?: string[];
  /** Phrases that look like an alias but are not this ingredient ("coconut milk" is not dairy). */
  excludes?: string[];
  category: LexiconCategory;
  severity: LexiconSeverity;
  summary: string;
  whyItMatters: string;
  tags: string[];
}

type EntryInput = Omit<LexiconEntry, "category" | "whyItMatters" | "tags"> & {
  whyItMatters?: string;
  tags?: string[];
};

function make(
  category: LexiconCategory,
  defaults: { whyItMatters: string; tags: string[] }
): (entry: EntryInput) => LexiconEntry {
  return (entry) => ({
    ...entry,
    category,
    whyItMatters: entry.whyItMatters ?? defaults.whyItMatters,
    tags: entry.tags ?? defaults.tags,
  });
}

// ---------------------------------------------------------------- sugars

const sugar = make("hidden-sugar", {
  whyItMatters:
    "Labels often split sweeteners across several names, so the total sugar load is bigger than any single line suggests.",
  tags: ["added sugar"],
});

const SUGARS: LexiconEntry[] = [
  sugar({
    id: "sugar-sugar",
    name: "Sugar",
    aliases: [
      "sugar", "added sugar", "added sugars", "cane sugar", "beet sugar", "brown sugar", "white sugar",
      "raw sugar", "caster sugar", "castor sugar", "icing sugar", "powdered sugar", "confectioners sugar",
      "granulated sugar", "refined sugar", "demerara sugar", "muscovado", "turbinado", "coconut sugar",
      "palm sugar", "date sugar", "sucrose", "sugar syrup", "candy sugar", "khand", "khandsari", "cheeni",
      "mishri", "shakkar", "bura",
    ],
    severity: "medium",
    summary: "Added sugar. Adds calories and sweetness without other nutrients.",
    whyItMatters:
      "Added sugar is the main thing health guidelines ask people to limit. The higher it sits in the list, the more of it there is.",
  }),
  sugar({
    id: "sugar-invert",
    name: "Invert sugar / syrup",
    aliases: ["invert sugar", "invert syrup", "invert sugar syrup", "inverted sugar syrup", "golden syrup", "liquid sugar"],
    severity: "medium",
    summary: "Sugar broken into glucose and fructose to keep products soft and sweet.",
  }),
  sugar({
    id: "sugar-glucose",
    name: "Glucose / glucose syrup",
    aliases: [
      "glucose", "glucose syrup", "liquid glucose", "glucose fructose syrup", "glucose-fructose syrup",
      "glucose solids", "glucose powder", "dried glucose syrup", "corn syrup solids",
    ],
    severity: "medium",
    summary: "A refined sugar syrup, usually made from corn or wheat starch.",
  }),
  sugar({
    id: "sugar-dextrose",
    name: "Dextrose",
    aliases: ["dextrose", "dextrose monohydrate", "anhydrous dextrose"],
    severity: "medium",
    summary: "A fast-digesting sugar that raises the product's total sugar load.",
  }),
  sugar({
    id: "sugar-fructose",
    name: "Fructose",
    aliases: ["fructose", "crystalline fructose", "fructose syrup", "fruit sugar", "levulose"],
    severity: "medium",
    summary: "A refined sugar, sometimes added in concentrated form.",
  }),
  sugar({
    id: "sugar-hfcs",
    name: "High-fructose corn syrup",
    aliases: ["high fructose corn syrup", "hfcs", "isoglucose", "fructose glucose syrup", "fructose-glucose syrup"],
    severity: "high",
    summary: "A concentrated industrial sweetener common in drinks and snacks.",
    whyItMatters: "It is a clear signal that sweetness is coming from an industrial syrup.",
  }),
  sugar({
    id: "sugar-corn-syrup",
    name: "Corn syrup",
    aliases: ["corn syrup", "maize syrup"],
    severity: "high",
    summary: "A refined syrup made from corn starch.",
  }),
  sugar({
    id: "sugar-maltose",
    name: "Maltose / malt syrup",
    aliases: [
      "maltose", "malt syrup", "barley malt syrup", "malted barley syrup", "rice syrup", "brown rice syrup",
      "rice malt syrup", "malt extract", "barley malt extract", "diastatic malt", "maltol",
    ],
    severity: "medium",
    summary: "A malt-based sugar or syrup used for sweetness and colour.",
  }),
  sugar({
    id: "sugar-maltodextrin",
    name: "Maltodextrin",
    aliases: ["maltodextrin", "maltodextrine"],
    severity: "medium",
    summary: "A processed starch that the body treats much like sugar.",
    whyItMatters: "It does not read like sugar, but it raises blood glucose quickly and is a sign of heavy processing.",
    tags: ["added sugar", "ultra-processed marker"],
  }),
  sugar({
    id: "sugar-honey",
    name: "Honey",
    aliases: ["honey", "honey powder"],
    severity: "low",
    summary: "A natural sweetener, but still counted as added sugar.",
  }),
  sugar({
    id: "sugar-jaggery",
    name: "Jaggery / gur",
    aliases: ["jaggery", "gur", "panela", "rapadura", "sucanat", "unrefined cane sugar"],
    severity: "low",
    summary: "Less refined cane sugar. Still sugar for your body.",
  }),
  sugar({
    id: "sugar-syrups",
    name: "Sweet syrup",
    aliases: [
      "agave", "agave syrup", "agave nectar", "maple syrup", "date syrup", "molasses", "treacle",
      "cane syrup", "cane juice", "evaporated cane juice", "dried cane syrup", "sorghum syrup",
      "coconut nectar", "carob syrup", "yacon syrup", "fruit syrup",
    ],
    severity: "medium",
    summary: "A syrup sweetener. Counts as added sugar.",
  }),
  sugar({
    id: "sugar-juice-concentrate",
    name: "Fruit juice concentrate",
    aliases: [
      "fruit juice concentrate", "apple juice concentrate", "grape juice concentrate", "pear juice concentrate",
      "concentrated fruit juice", "concentrated apple juice", "concentrated grape juice", "juice concentrate",
    ],
    severity: "medium",
    summary: "Concentrated juice used as a sweetener. Counts as added sugar.",
  }),
  sugar({
    id: "sugar-lactose-added",
    name: "Lactose (added)",
    aliases: ["lactose"],
    excludes: ["lactose free"],
    severity: "low",
    summary: "Milk sugar, often added as a filler or browning agent.",
    tags: ["added sugar", "dairy"],
  }),
];

// ---------------------------------------------------------------- additives

const additive = make("additive", {
  whyItMatters: "Approved for use, but it shows the product was formulated for shelf life, texture or appearance.",
  tags: ["additive"],
});

const COLOUR_WHY =
  "Artificial colours only change how food looks. Some (the 'Southampton six') carry a warning in the EU about activity and attention in children.";

const ADDITIVES: LexiconEntry[] = [
  // Colours
  additive({ id: "add-tartrazine", name: "Tartrazine (yellow 5)", aliases: ["tartrazine", "yellow 5", "fd c yellow 5"], codes: ["102"], severity: "high", summary: "Synthetic yellow colour.", whyItMatters: COLOUR_WHY, tags: ["artificial colour"] }),
  additive({ id: "add-quinoline-yellow", name: "Quinoline yellow", aliases: ["quinoline yellow"], codes: ["104"], severity: "high", summary: "Synthetic yellow-green colour.", whyItMatters: COLOUR_WHY, tags: ["artificial colour"] }),
  additive({ id: "add-sunset-yellow", name: "Sunset yellow (yellow 6)", aliases: ["sunset yellow", "sunset yellow fcf", "yellow 6", "fd c yellow 6"], codes: ["110"], severity: "high", summary: "Synthetic orange colour.", whyItMatters: COLOUR_WHY, tags: ["artificial colour"] }),
  additive({ id: "add-carmoisine", name: "Carmoisine / azorubine", aliases: ["carmoisine", "azorubine"], codes: ["122"], severity: "high", summary: "Synthetic red colour.", whyItMatters: COLOUR_WHY, tags: ["artificial colour"] }),
  additive({ id: "add-ponceau", name: "Ponceau 4R", aliases: ["ponceau 4r", "ponceau", "cochineal red a"], codes: ["124"], severity: "high", summary: "Synthetic red colour.", whyItMatters: COLOUR_WHY, tags: ["artificial colour"] }),
  additive({ id: "add-erythrosine", name: "Erythrosine (red 3)", aliases: ["erythrosine", "red 3", "fd c red 3"], codes: ["127"], severity: "high", summary: "Synthetic pink-red colour, now banned in US foods.", whyItMatters: COLOUR_WHY, tags: ["artificial colour"] }),
  additive({ id: "add-allura-red", name: "Allura red (red 40)", aliases: ["allura red", "allura red ac", "red 40", "fd c red 40"], codes: ["129"], severity: "high", summary: "Synthetic red colour.", whyItMatters: COLOUR_WHY, tags: ["artificial colour"] }),
  additive({ id: "add-brilliant-blue", name: "Brilliant blue (blue 1)", aliases: ["brilliant blue", "brilliant blue fcf", "blue 1", "fd c blue 1"], codes: ["133"], severity: "medium", summary: "Synthetic blue colour.", whyItMatters: COLOUR_WHY, tags: ["artificial colour"] }),
  additive({ id: "add-indigo-carmine", name: "Indigo carmine (blue 2)", aliases: ["indigo carmine", "indigotine", "blue 2"], codes: ["132"], severity: "medium", summary: "Synthetic blue colour.", whyItMatters: COLOUR_WHY, tags: ["artificial colour"] }),
  additive({ id: "add-fast-green", name: "Fast green (green 3)", aliases: ["fast green", "fast green fcf", "green 3"], codes: ["143"], severity: "medium", summary: "Synthetic green colour.", whyItMatters: COLOUR_WHY, tags: ["artificial colour"] }),
  additive({ id: "add-caramel-colour", name: "Caramel colour", aliases: ["caramel colour", "caramel color", "caramel colouring", "caramel coloring", "ammonia caramel", "sulphite ammonia caramel", "sulfite ammonia caramel"], codes: ["150", "150a", "150b", "150c", "150d"], severity: "medium", summary: "Brown colouring. Classes III and IV (150c, 150d) are made with ammonia.", tags: ["colour"] }),
  additive({ id: "add-titanium-dioxide", name: "Titanium dioxide", aliases: ["titanium dioxide"], codes: ["171"], severity: "high", summary: "White pigment banned as a food additive in the EU since 2022.", tags: ["colour"] }),
  additive({ id: "add-artificial-colour", name: "Artificial colour", aliases: ["artificial colour", "artificial color", "artificial colours", "artificial colors", "synthetic colour", "synthetic food colour", "permitted synthetic food colour", "permitted synthetic food colours", "added colour", "added colours", "color added"], severity: "medium", summary: "Unnamed synthetic colouring.", whyItMatters: COLOUR_WHY, tags: ["artificial colour"] }),

  // Preservatives
  additive({ id: "add-sorbic-acid", name: "Sorbic acid", aliases: ["sorbic acid"], codes: ["200"], severity: "low", summary: "Preservative that stops mould and yeast.", tags: ["preservative"] }),
  additive({ id: "add-potassium-sorbate", name: "Potassium sorbate", aliases: ["potassium sorbate"], codes: ["202"], severity: "low", summary: "Preservative that stops mould and yeast.", tags: ["preservative"] }),
  additive({ id: "add-calcium-sorbate", name: "Calcium sorbate", aliases: ["calcium sorbate"], codes: ["203"], severity: "low", summary: "Preservative that stops mould and yeast.", tags: ["preservative"] }),
  additive({ id: "add-benzoic-acid", name: "Benzoic acid", aliases: ["benzoic acid"], codes: ["210"], severity: "medium", summary: "Preservative used in acidic foods and drinks.", tags: ["preservative"] }),
  additive({ id: "add-sodium-benzoate", name: "Sodium benzoate", aliases: ["sodium benzoate"], codes: ["211"], severity: "medium", summary: "Preservative used in acidic foods and drinks.", whyItMatters: "With vitamin C it can form small amounts of benzene, and it signals a product built for long shelf life.", tags: ["preservative"] }),
  additive({ id: "add-potassium-benzoate", name: "Potassium benzoate", aliases: ["potassium benzoate"], codes: ["212"], severity: "medium", summary: "Preservative used in acidic foods and drinks.", tags: ["preservative"] }),
  additive({ id: "add-parabens", name: "Parabens", aliases: ["methylparaben", "propylparaben", "ethylparaben", "paraben"], codes: ["214", "215", "218", "219"], severity: "medium", summary: "Preservatives more common in cosmetics than food.", tags: ["preservative"] }),
  additive({ id: "add-nitrite", name: "Sodium / potassium nitrite", aliases: ["sodium nitrite", "potassium nitrite", "nitrite"], codes: ["249", "250"], severity: "high", summary: "Curing salt used in processed meats.", whyItMatters: "Nitrites in processed meat can form nitrosamines, which is why WHO classifies processed meat as a cancer risk.", tags: ["preservative", "processed meat"] }),
  additive({ id: "add-nitrate", name: "Sodium / potassium nitrate", aliases: ["sodium nitrate", "potassium nitrate"], codes: ["251", "252"], severity: "high", summary: "Curing salt used in processed meats.", whyItMatters: "Nitrates turn into nitrites, which can form nitrosamines during cooking.", tags: ["preservative", "processed meat"] }),
  additive({ id: "add-propionate", name: "Propionates", aliases: ["propionic acid", "calcium propionate", "sodium propionate", "potassium propionate"], codes: ["280", "281", "282", "283"], severity: "low", summary: "Preservative that stops mould in bread and bakery items.", tags: ["preservative"] }),
  additive({ id: "add-natamycin", name: "Natamycin", aliases: ["natamycin"], codes: ["235"], severity: "low", summary: "Anti-mould preservative used on cheese and sausages.", tags: ["preservative"] }),
  additive({ id: "add-nisin", name: "Nisin", aliases: ["nisin"], codes: ["234"], severity: "low", summary: "Natural antibacterial preservative.", tags: ["preservative"] }),
  additive({ id: "add-unnamed-preservative", name: "Preservative (unnamed)", aliases: ["preservative", "preservatives", "class ii preservative", "class 2 preservative", "permitted preservative", "permitted preservatives"], severity: "low", summary: "A preservative is used but not named.", tags: ["preservative"] }),

  // Antioxidants
  additive({ id: "add-bha", name: "BHA", aliases: ["bha", "butylated hydroxyanisole"], codes: ["320"], severity: "high", summary: "Synthetic antioxidant that keeps fats from going rancid.", whyItMatters: "Listed as 'reasonably anticipated to be a human carcinogen' by the US National Toxicology Program.", tags: ["antioxidant"] }),
  additive({ id: "add-bht", name: "BHT", aliases: ["bht", "butylated hydroxytoluene"], codes: ["321"], severity: "medium", summary: "Synthetic antioxidant that keeps fats from going rancid.", tags: ["antioxidant"] }),
  additive({ id: "add-tbhq", name: "TBHQ", aliases: ["tbhq", "tertiary butylhydroquinone", "tert butylhydroquinone"], codes: ["319"], severity: "medium", summary: "Synthetic antioxidant common in fried snacks and oils.", tags: ["antioxidant"] }),
  additive({ id: "add-propyl-gallate", name: "Propyl gallate", aliases: ["propyl gallate"], codes: ["310"], severity: "medium", summary: "Synthetic antioxidant for fats and oils.", tags: ["antioxidant"] }),

  // Sweeteners
  additive({ id: "add-aspartame", name: "Aspartame", aliases: ["aspartame"], codes: ["951"], severity: "high", summary: "Artificial sweetener.", whyItMatters: "Classified by IARC in 2023 as 'possibly carcinogenic'. Must be avoided by people with phenylketonuria.", tags: ["artificial sweetener"] }),
  additive({ id: "add-sucralose", name: "Sucralose", aliases: ["sucralose"], codes: ["955"], severity: "medium", summary: "Artificial sweetener, about 600 times sweeter than sugar.", tags: ["artificial sweetener"] }),
  additive({ id: "add-acesulfame", name: "Acesulfame K", aliases: ["acesulfame k", "acesulfame potassium", "acesulfame", "ace k"], codes: ["950"], severity: "medium", summary: "Artificial sweetener.", tags: ["artificial sweetener"] }),
  additive({ id: "add-saccharin", name: "Saccharin", aliases: ["saccharin", "sodium saccharin"], codes: ["954"], severity: "medium", summary: "Artificial sweetener.", tags: ["artificial sweetener"] }),
  additive({ id: "add-cyclamate", name: "Cyclamate", aliases: ["cyclamate", "sodium cyclamate"], codes: ["952"], severity: "medium", summary: "Artificial sweetener, banned in the US.", tags: ["artificial sweetener"] }),
  additive({ id: "add-neotame", name: "Neotame / advantame", aliases: ["neotame", "advantame"], codes: ["961", "969"], severity: "medium", summary: "High-intensity artificial sweetener.", tags: ["artificial sweetener"] }),
  additive({ id: "add-stevia", name: "Steviol glycosides (stevia)", aliases: ["stevia", "steviol glycosides", "steviol glycoside", "rebaudioside a", "reb a", "stevia extract"], codes: ["960", "960a"], severity: "low", summary: "Plant-derived zero-calorie sweetener.", tags: ["sweetener"] }),
  additive({ id: "add-polyols", name: "Sugar alcohol (polyol)", aliases: ["sorbitol", "mannitol", "xylitol", "maltitol", "maltitol syrup", "isomalt", "lactitol", "erythritol", "polyglycitol syrup", "hydrogenated starch hydrolysate"], codes: ["420", "421", "953", "965", "966", "967", "968"], severity: "low", summary: "Sugar alcohol used as a lower-calorie sweetener.", whyItMatters: "Can cause bloating or a laxative effect in larger amounts.", tags: ["sweetener", "sugar alcohol"] }),
  additive({ id: "add-unnamed-sweetener", name: "Artificial sweetener (unnamed)", aliases: ["artificial sweetener", "artificial sweeteners", "non nutritive sweetener", "non nutritive sweeteners", "intense sweetener"], severity: "medium", summary: "A non-sugar sweetener is used but not named.", tags: ["artificial sweetener"] }),

  // Flavour enhancers
  additive({ id: "add-msg", name: "Monosodium glutamate (MSG)", aliases: ["monosodium glutamate", "msg", "glutamate", "monosodium l glutamate"], codes: ["621"], severity: "medium", summary: "Flavour enhancer that boosts savoury taste.", whyItMatters: "Not harmful for most people, but it signals engineered flavour intensity.", tags: ["flavour enhancer"] }),
  additive({ id: "add-glutamates", name: "Glutamates", aliases: ["glutamic acid", "monopotassium glutamate", "calcium glutamate"], codes: ["620", "622", "623", "625"], severity: "medium", summary: "Flavour enhancers related to MSG.", tags: ["flavour enhancer"] }),
  additive({ id: "add-ribonucleotides", name: "Ribonucleotides", aliases: ["disodium guanylate", "disodium inosinate", "disodium 5 ribonucleotides", "disodium ribonucleotides", "calcium ribonucleotides", "guanylic acid", "inosinic acid"], codes: ["626", "627", "630", "631", "634", "635"], severity: "medium", summary: "Flavour enhancers usually paired with MSG.", tags: ["flavour enhancer"] }),
  additive({ id: "add-unnamed-enhancer", name: "Flavour enhancer (unnamed)", aliases: ["flavour enhancer", "flavor enhancer", "flavour enhancers", "flavor enhancers"], severity: "medium", summary: "A flavour enhancer is used but not named.", tags: ["flavour enhancer"] }),

  // Emulsifiers, stabilisers, thickeners
  additive({ id: "add-lecithin", name: "Lecithin", aliases: ["lecithin", "lecithins", "soy lecithin", "soya lecithin", "sunflower lecithin", "rapeseed lecithin"], codes: ["322", "322i"], severity: "low", summary: "Emulsifier that keeps oil and water mixed.", tags: ["emulsifier"] }),
  additive({ id: "add-mono-diglycerides", name: "Mono- and diglycerides", aliases: ["mono and diglycerides", "mono and diglycerides of fatty acids", "monoglycerides", "diglycerides", "mono and di glycerides"], codes: ["471"], severity: "medium", summary: "Emulsifier made from fats. Can contain small amounts of trans fat.", tags: ["emulsifier"] }),
  additive({ id: "add-esters-glycerides", name: "Esters of mono- and diglycerides", aliases: ["datem", "diacetyl tartaric acid esters", "acetic acid esters of mono and diglycerides", "lactic acid esters of mono and diglycerides", "citric acid esters of mono and diglycerides"], codes: ["472", "472a", "472b", "472c", "472e"], severity: "medium", summary: "Emulsifier used in bread and baked goods.", tags: ["emulsifier"] }),
  additive({ id: "add-pgpr", name: "PGPR", aliases: ["polyglycerol polyricinoleate", "pgpr"], codes: ["476"], severity: "medium", summary: "Emulsifier used to cut cocoa butter in cheaper chocolate.", tags: ["emulsifier"] }),
  additive({ id: "add-stearoyl-lactylate", name: "Stearoyl lactylates", aliases: ["sodium stearoyl lactylate", "calcium stearoyl lactylate", "ssl"], codes: ["481", "482"], severity: "low", summary: "Dough conditioner and emulsifier.", tags: ["emulsifier"] }),
  additive({ id: "add-polysorbate", name: "Polysorbates", aliases: ["polysorbate", "polysorbate 80", "polysorbate 60", "polysorbate 20", "tween 80"], codes: ["432", "433", "434", "435", "436"], severity: "medium", summary: "Synthetic emulsifier.", whyItMatters: "Animal studies link some emulsifiers to changes in gut bacteria; human evidence is still limited.", tags: ["emulsifier"] }),
  additive({ id: "add-sorbitan", name: "Sorbitan esters", aliases: ["sorbitan monostearate", "sorbitan tristearate"], codes: ["491", "492"], severity: "low", summary: "Synthetic emulsifier.", tags: ["emulsifier"] }),
  additive({ id: "add-carrageenan", name: "Carrageenan", aliases: ["carrageenan", "carrageenans", "processed eucheuma seaweed"], codes: ["407", "407a"], severity: "medium", summary: "Seaweed-based thickener.", whyItMatters: "Some studies suggest it can irritate the gut; it is banned in infant formula in the EU.", tags: ["thickener"] }),
  additive({ id: "add-cmc", name: "Carboxymethyl cellulose", aliases: ["carboxymethyl cellulose", "carboxymethylcellulose", "sodium carboxymethyl cellulose", "cellulose gum", "cmc"], codes: ["466"], severity: "medium", summary: "Synthetic thickener and emulsifier.", whyItMatters: "Human studies link it to changes in gut bacteria.", tags: ["thickener", "emulsifier"] }),
  additive({ id: "add-modified-cellulose", name: "Modified cellulose", aliases: ["methyl cellulose", "methylcellulose", "hydroxypropyl methylcellulose", "hpmc", "microcrystalline cellulose", "powdered cellulose"], codes: ["460", "461", "463", "464", "465"], severity: "low", summary: "Plant-fibre-based thickener or filler.", tags: ["thickener"] }),
  additive({ id: "add-gums", name: "Gum (thickener)", aliases: ["xanthan gum", "guar gum", "gum arabic", "acacia gum", "gum acacia", "locust bean gum", "carob bean gum", "gellan gum", "tara gum", "tragacanth", "karaya gum", "konjac", "konjac gum"], codes: ["410", "412", "413", "414", "415", "416", "417", "418", "425"], severity: "low", summary: "Thickener or stabiliser.", tags: ["thickener"] }),
  additive({ id: "add-pectin-agar", name: "Pectin / agar / alginate", aliases: ["pectin", "agar", "agar agar", "sodium alginate", "alginate", "alginic acid"], codes: ["440", "406", "400", "401", "402", "404"], severity: "low", summary: "Gelling agent, usually plant or seaweed based.", tags: ["thickener"] }),
  additive({ id: "add-unnamed-emulsifier", name: "Emulsifier / stabiliser (unnamed)", aliases: ["emulsifier", "emulsifiers", "stabiliser", "stabilizer", "stabilisers", "stabilizers", "thickener", "thickeners", "gelling agent", "emulsifying agent"], severity: "low", summary: "A texture additive is used but not named.", tags: ["emulsifier"] }),

  // Phosphates, acids, raising agents, others
  additive({ id: "add-phosphates", name: "Phosphates", aliases: ["phosphoric acid", "sodium phosphate", "disodium phosphate", "trisodium phosphate", "sodium tripolyphosphate", "sodium hexametaphosphate", "tetrasodium pyrophosphate", "sodium acid pyrophosphate", "disodium diphosphate", "pentasodium triphosphate", "polyphosphates", "diphosphates", "triphosphates", "calcium phosphate", "potassium phosphate"], codes: ["338", "339", "340", "341", "343", "450", "451", "452"], severity: "medium", summary: "Phosphate additive for texture, moisture or acidity.", whyItMatters: "Phosphate additives are absorbed more fully than natural phosphorus, which matters for kidney and heart health.", tags: ["phosphate"] }),
  additive({ id: "add-sulphites", name: "Sulphites", aliases: ["sulphur dioxide", "sulfur dioxide", "sodium metabisulphite", "sodium metabisulfite", "potassium metabisulphite", "potassium metabisulfite", "sodium sulphite", "sodium sulfite", "sodium bisulphite", "sodium bisulfite"], codes: ["220", "221", "222", "223", "224", "225", "226", "227", "228"], severity: "medium", summary: "Preservative and bleaching agent.", tags: ["preservative"] }),
  additive({ id: "add-aluminium", name: "Aluminium-based additive", aliases: ["sodium aluminium phosphate", "sodium aluminum phosphate", "aluminium silicate", "aluminum silicate", "sodium aluminosilicate", "aluminium lake", "aluminum lake"], codes: ["173", "523", "541", "554", "555", "556", "559"], severity: "medium", summary: "Additive containing aluminium.", tags: ["additive"] }),
  additive({ id: "add-silicon-dioxide", name: "Anti-caking agent", aliases: ["silicon dioxide", "silica", "anti caking agent", "anticaking agent", "free flow agent", "magnesium carbonate", "tricalcium phosphate"], codes: ["551", "504", "341iii"], severity: "low", summary: "Keeps powders from clumping.", tags: ["anti-caking agent"] }),
  additive({ id: "add-azodicarbonamide", name: "Azodicarbonamide", aliases: ["azodicarbonamide"], codes: ["927a"], severity: "high", summary: "Flour bleaching agent banned in the EU.", tags: ["flour treatment"] }),
  additive({ id: "add-potassium-bromate", name: "Potassium bromate", aliases: ["potassium bromate", "bromated flour"], codes: ["924"], severity: "high", summary: "Flour improver banned in the EU, UK, Canada and India.", tags: ["flour treatment"] }),
  additive({ id: "add-brominated-oil", name: "Brominated vegetable oil", aliases: ["brominated vegetable oil", "bvo"], codes: ["443"], severity: "high", summary: "Emulsifier for citrus drinks, banned in the US since 2024.", tags: ["emulsifier"] }),
  additive({ id: "add-caffeine", name: "Caffeine", aliases: ["caffeine", "guarana", "guarana extract", "taurine"], severity: "low", summary: "Added stimulant (caffeine, guarana or taurine).", whyItMatters: "Worth knowing if you are pregnant, sensitive to caffeine, or giving it to children.", tags: ["stimulant"] }),
  additive({ id: "add-carmine", name: "Carmine / cochineal", aliases: ["carmine", "cochineal", "carminic acid", "natural red 4"], codes: ["120"], severity: "low", summary: "Red colour made from insects.", whyItMatters: "Not vegan or vegetarian, and a known allergy trigger for a small number of people.", tags: ["colour", "animal-derived"] }),
  additive({ id: "add-gelatin", name: "Gelatin", aliases: ["gelatin", "gelatine", "bovine gelatin", "pork gelatin"], codes: ["441"], severity: "low", summary: "Gelling agent made from animal collagen.", tags: ["animal-derived"] }),
  additive({ id: "add-shellac", name: "Shellac", aliases: ["shellac", "confectioners glaze"], codes: ["904"], severity: "low", summary: "Insect-derived glazing agent.", tags: ["glazing agent", "animal-derived"] }),
];

// ---------------------------------------------------------------- allergens

const allergen = make("allergen", {
  whyItMatters: "One of the major food allergens that labels must declare. It can hide inside other ingredient names.",
  tags: ["allergen"],
});

const ALLERGENS: LexiconEntry[] = [
  allergen({ id: "allergen-milk", name: "Milk", aliases: ["milk", "whole milk", "skimmed milk", "skim milk", "milk powder", "milk solids", "milk fat", "milkfat", "butter", "butterfat", "butter oil", "butteroil", "cream", "whey", "whey powder", "whey protein", "whey protein concentrate", "casein", "caseinate", "sodium caseinate", "calcium caseinate", "lactalbumin", "lactoglobulin", "cheese", "yogurt", "yoghurt", "curd", "dahi", "ghee", "paneer", "khoa", "khoya", "buttermilk", "condensed milk", "milk protein", "dairy", "lactose"], excludes: ["coconut milk", "almond milk", "soy milk", "soya milk", "oat milk", "rice milk", "cashew milk", "coconut cream", "coconut milk powder", "cocoa butter", "peanut butter", "nut butter", "almond butter", "shea butter", "butter beans", "cream of tartar", "milk thistle", "dairy free", "milk free", "non dairy"], severity: "high", summary: "Milk or a milk-derived ingredient.", whyItMatters: "Milk can appear as whey, casein, lactose, ghee and more, so it is easy to miss.", tags: ["allergen", "dairy"] }),
  allergen({ id: "allergen-egg", name: "Egg", aliases: ["egg", "eggs", "egg white", "egg yolk", "whole egg", "egg powder", "dried egg", "albumen", "albumin", "ovalbumin", "ovomucoid", "lysozyme", "mayonnaise", "meringue"], severity: "high", summary: "Egg or an egg-derived ingredient.", tags: ["allergen"] }),
  allergen({ id: "allergen-peanut", name: "Peanut", aliases: ["peanut", "peanuts", "groundnut", "groundnuts", "arachis oil", "arachis", "peanut butter", "peanut oil", "monkey nuts"], severity: "high", summary: "Peanut, one of the most serious food allergens.", tags: ["allergen", "nuts"] }),
  allergen({ id: "allergen-tree-nut", name: "Tree nuts", aliases: ["almond", "almonds", "cashew", "cashews", "cashew nut", "walnut", "walnuts", "pecan", "pecans", "pistachio", "pistachios", "hazelnut", "hazelnuts", "filbert", "macadamia", "brazil nut", "brazil nuts", "pine nut", "pine nuts", "nuts", "tree nut", "tree nuts", "mixed nuts", "praline", "marzipan", "nougat", "chironji"], severity: "high", summary: "A tree nut.", tags: ["allergen", "nuts"] }),
  allergen({ id: "allergen-soy", name: "Soy", aliases: ["soy", "soya", "soybean", "soybeans", "soya bean", "soya beans", "soy protein", "soya protein", "soy flour", "soya flour", "soy sauce", "tofu", "edamame", "miso", "tempeh", "textured vegetable protein", "tvp"], severity: "high", summary: "Soy or a soy-derived ingredient.", whyItMatters: "Soy is easy to miss when it appears as lecithin, protein isolate or vegetable protein.", tags: ["allergen"] }),
  allergen({ id: "allergen-gluten", name: "Gluten (wheat, barley, rye)", aliases: ["wheat", "wheat flour", "whole wheat", "whole wheat flour", "refined wheat flour", "maida", "atta", "sooji", "suji", "rava", "semolina", "durum", "spelt", "kamut", "farro", "bulgur", "couscous", "seitan", "gluten", "wheat gluten", "vital wheat gluten", "barley", "barley malt", "malt", "malted barley", "malt extract", "malt flour", "rye", "triticale", "wheat starch", "breadcrumbs", "bread crumbs"], severity: "high", summary: "A gluten-containing grain.", whyItMatters: "A concern for coeliac disease, wheat allergy or gluten sensitivity. Gluten also hides in malt and some flavourings.", tags: ["allergen", "gluten"] }),
  allergen({ id: "allergen-fish", name: "Fish", aliases: ["fish", "fish extract", "fish sauce", "fish oil", "fish gelatin", "salmon", "cod", "tuna", "sardine", "sardines", "anchovy", "anchovies", "herring", "mackerel", "pollock", "haddock", "tilapia", "trout", "basa", "pangasius", "bonito", "surimi", "worcestershire sauce"], severity: "high", summary: "Fish or a fish-derived ingredient.", whyItMatters: "Fish appears in extracts, sauces and seasonings, so it is easy to miss.", tags: ["allergen", "seafood"] }),
  allergen({ id: "allergen-crustacean", name: "Crustaceans", aliases: ["shrimp", "shrimps", "prawn", "prawns", "crab", "lobster", "crayfish", "langoustine", "krill", "crustacean", "crustaceans", "shellfish"], severity: "high", summary: "A crustacean shellfish.", tags: ["allergen", "seafood"] }),
  allergen({ id: "allergen-mollusc", name: "Molluscs", aliases: ["mollusc", "molluscs", "mollusk", "mollusks", "clam", "clams", "mussel", "mussels", "oyster", "oysters", "oyster sauce", "scallop", "scallops", "squid", "calamari", "octopus", "snail", "escargot"], severity: "high", summary: "A mollusc.", tags: ["allergen", "seafood"] }),
  allergen({ id: "allergen-sesame", name: "Sesame", aliases: ["sesame", "sesame seed", "sesame seeds", "sesame oil", "tahini", "tahina", "til", "gingelly", "gingelly oil", "benne"], severity: "high", summary: "Sesame.", tags: ["allergen"] }),
  allergen({ id: "allergen-mustard", name: "Mustard", aliases: ["mustard", "mustard seed", "mustard seeds", "mustard powder", "mustard oil", "mustard flour", "rai", "sarson"], severity: "high", summary: "Mustard.", tags: ["allergen"] }),
  allergen({ id: "allergen-celery", name: "Celery", aliases: ["celery", "celeriac", "celery seed", "celery salt", "celery powder"], severity: "high", summary: "Celery (an EU/UK declared allergen).", tags: ["allergen"] }),
  allergen({ id: "allergen-lupin", name: "Lupin", aliases: ["lupin", "lupine", "lupin flour", "lupini"], severity: "high", summary: "Lupin (an EU/UK declared allergen).", tags: ["allergen"] }),
  allergen({ id: "allergen-sulphites", name: "Sulphites", aliases: ["sulphites", "sulfites", "sulphite", "sulfite"], codes: ["220", "221", "222", "223", "224", "225", "226", "227", "228"], severity: "medium", summary: "Sulphites (a declared allergen above 10 mg/kg).", whyItMatters: "Can trigger reactions in people with asthma or sulphite sensitivity.", tags: ["allergen", "sulphites"] }),
];

// ---------------------------------------------------------------- ultra-processing markers

const marker = make("ultra-processed", {
  whyItMatters:
    "Ingredients like this are rarely used in home cooking. Under the NOVA system they mark a food as ultra-processed.",
  tags: ["ultra-processed marker"],
});

const MARKERS: LexiconEntry[] = [
  marker({ id: "up-hydrogenated-oil", name: "Hydrogenated fat", aliases: ["hydrogenated oil", "hydrogenated vegetable oil", "hydrogenated fat", "partially hydrogenated", "partially hydrogenated oil", "hydrogenated vegetable fat", "vanaspati", "vegetable shortening", "shortening", "margarine"], severity: "high", summary: "Industrially hardened fat. Partly hydrogenated fats contain trans fat.", whyItMatters: "Trans fats raise LDL cholesterol and heart disease risk; many countries now limit or ban them.", tags: ["ultra-processed marker", "trans fat"] }),
  marker({ id: "up-interesterified", name: "Interesterified fat", aliases: ["interesterified fat", "interesterified oil", "interesterified vegetable fat", "interesterified vegetable oil"], severity: "high", summary: "Industrially restructured fat used to replace trans fats.", tags: ["ultra-processed marker", "fat"] }),
  marker({ id: "up-palm-oil", name: "Palm oil / palmolein", aliases: ["palm oil", "palmolein", "palmolein oil", "palm kernel oil", "palm fat", "fractionated palm oil", "palm kernel fat", "refined palm oil"], severity: "low", summary: "Refined palm fat, high in saturated fat.", whyItMatters: "Cheap and shelf-stable, which is why it is everywhere in packaged snacks. It is high in saturated fat.", tags: ["refined fat"] }),
  marker({ id: "up-modified-starch", name: "Modified starch", aliases: ["modified starch", "modified corn starch", "modified maize starch", "modified tapioca starch", "modified potato starch", "modified food starch", "thickener modified starch", "acetylated distarch adipate", "hydroxypropyl distarch phosphate", "oxidised starch", "oxidized starch"], codes: ["1404", "1410", "1412", "1413", "1414", "1420", "1422", "1440", "1442", "1450", "1451"], severity: "medium", summary: "Chemically altered starch for texture and stability.", tags: ["ultra-processed marker", "thickener"] }),
  marker({ id: "up-protein-isolate", name: "Protein isolate / concentrate", aliases: ["protein isolate", "soy protein isolate", "soya protein isolate", "whey protein isolate", "pea protein isolate", "milk protein isolate", "milk protein concentrate", "protein concentrate", "isolated soy protein", "isolated soya protein"], severity: "medium", summary: "A refined protein fraction added to change texture or nutrition numbers.", tags: ["ultra-processed marker"] }),
  marker({ id: "up-hydrolysed-protein", name: "Hydrolysed protein", aliases: ["hydrolysed vegetable protein", "hydrolyzed vegetable protein", "hydrolysed protein", "hydrolyzed protein", "hydrolysed soy protein", "hydrolyzed soy protein", "hvp", "autolysed yeast", "autolyzed yeast", "yeast extract", "autolysed yeast extract"], severity: "medium", summary: "Broken-down protein used as a source of savoury flavour (natural glutamate).", tags: ["ultra-processed marker", "flavour enhancer"] }),
  marker({ id: "up-artificial-flavour", name: "Artificial / nature-identical flavour", aliases: ["artificial flavour", "artificial flavor", "artificial flavours", "artificial flavors", "artificial flavouring", "artificial flavoring", "artificial flavouring substances", "nature identical flavour", "nature identical flavor", "nature identical flavouring", "nature identical flavoring", "nature identical flavouring substances", "added flavour", "added flavor", "added flavours", "flavouring substances", "flavoring substances", "smoke flavour", "smoke flavouring", "vanillin", "ethyl vanillin"], severity: "medium", summary: "Lab-made flavouring.", whyItMatters: "Flavourings make a product taste of something that is not really in it in that amount, a hallmark of ultra-processed food.", tags: ["ultra-processed marker", "flavouring"] }),
  marker({ id: "up-mechanically-separated", name: "Mechanically separated meat", aliases: ["mechanically separated meat", "mechanically separated chicken", "mechanically recovered meat", "mechanically separated poultry"], severity: "high", summary: "Meat paste recovered from bones by machine.", tags: ["ultra-processed marker", "processed meat"] }),
  marker({ id: "up-hydrolysed-starch", name: "Starch hydrolysate / polydextrose", aliases: ["polydextrose", "starch hydrolysate", "resistant dextrin", "soluble corn fibre", "soluble corn fiber", "oligofructose", "fructooligosaccharides", "inulin"], codes: ["1200"], severity: "low", summary: "Processed carbohydrate or fibre added to change texture or nutrition claims.", tags: ["ultra-processed marker"] }),
];

export const LEXICON: LexiconEntry[] = [...SUGARS, ...ADDITIVES, ...ALLERGENS, ...MARKERS];

/**
 * Ingredients that are ordinary food. They are not flagged and are not sent
 * to the AI as "unknown". Checked against the whole normalized ingredient.
 */
export const BENIGN_INGREDIENTS = new Set([
  "water", "filtered water", "carbonated water", "purified water", "drinking water", "mineral water",
  "salt", "iodised salt", "iodized salt", "sea salt", "rock salt", "black salt", "himalayan salt", "table salt",
  "spices", "spice", "mixed spices", "spices and condiments", "condiments", "herbs", "mixed herbs", "dried herbs",
  "flour", "rice flour", "corn flour", "cornflour", "maize flour", "gram flour", "besan", "oat flour", "tapioca flour",
  "starch", "corn starch", "cornstarch", "maize starch", "potato starch", "tapioca starch", "rice starch", "pea starch",
  "oil", "vegetable oil", "sunflower oil", "rapeseed oil", "canola oil", "olive oil", "extra virgin olive oil",
  "rice bran oil", "groundnut oil", "corn oil", "coconut oil", "cottonseed oil", "refined oil", "edible vegetable oil",
  "refined sunflower oil", "refined vegetable oil", "refined rice bran oil", "refined cottonseed oil",
  "cocoa", "cocoa powder", "cocoa solids", "cocoa mass", "cocoa butter", "cocoa liquor", "cacao", "chocolate",
  "coffee", "tea", "green tea", "tea extract", "coffee extract",
  "rice", "brown rice", "basmati rice", "oats", "rolled oats", "oat flakes", "whole grain oats", "corn", "maize",
  "millet", "ragi", "jowar", "bajra", "quinoa", "buckwheat", "amaranth", "sorghum", "puffed rice", "poha",
  "lentils", "dal", "chickpeas", "chana", "beans", "kidney beans", "black beans", "peas", "green peas",
  "potato", "potatoes", "dehydrated potato", "tomato", "tomatoes", "tomato paste", "tomato puree", "onion", "onions",
  "onion powder", "dehydrated onion", "garlic", "garlic powder", "dehydrated garlic", "ginger", "ginger powder",
  "carrot", "carrots", "spinach", "capsicum", "bell pepper", "chilli", "chili", "chillies", "red chilli",
  "red chilli powder", "chilli powder", "chili powder", "green chilli", "black pepper", "pepper", "white pepper",
  "turmeric", "turmeric powder", "cumin", "cumin powder", "jeera", "coriander", "coriander powder", "dhania",
  "cardamom", "cinnamon", "clove", "cloves", "nutmeg", "fenugreek", "kasuri methi", "methi", "fennel", "saunf",
  "asafoetida", "hing", "ajwain", "carom seeds", "bay leaf", "curry leaves", "mint", "oregano", "basil", "thyme",
  "rosemary", "parsley", "paprika", "garam masala", "dry mango powder", "amchur", "mango powder", "tamarind",
  "lemon juice", "lime juice", "vinegar", "apple cider vinegar", "yeast", "baker's yeast", "active dry yeast",
  "vanilla", "vanilla extract", "vanilla bean", "natural flavour", "natural flavor", "natural flavours",
  "natural flavors", "natural flavouring", "natural flavoring", "natural vanilla flavour",
  "apple", "banana", "mango", "orange", "lemon", "strawberry", "strawberries", "raspberry", "blueberry",
  "blueberries", "cranberry", "cranberries", "raisins", "dates", "figs", "apricot", "pineapple", "coconut",
  "desiccated coconut", "coconut milk", "coconut milk powder", "coconut cream", "oat milk", "rice milk", "fruit", "fruits", "dried fruit", "vegetables", "vegetable", "mixed vegetables",
  "chia seeds", "flax seeds", "flaxseed", "linseed", "pumpkin seeds", "sunflower seeds", "watermelon seeds",
  "melon seeds", "seeds",
  "citric acid", "acidity regulator", "acidity regulators", "acid regulator", "lactic acid", "malic acid",
  "ascorbic acid", "vitamin c", "antioxidant", "antioxidants", "tocopherols", "mixed tocopherols", "vitamin e",
  "rosemary extract", "baking soda", "sodium bicarbonate", "sodium hydrogen carbonate", "raising agent",
  "raising agents", "leavening", "leavening agent", "baking powder", "ammonium bicarbonate",
  "ammonium hydrogen carbonate", "calcium carbonate", "potassium chloride", "calcium chloride", "magnesium chloride",
  "sodium citrate", "trisodium citrate", "potassium citrate", "calcium citrate", "sodium acetate", "sodium lactate",
  "calcium lactate", "potassium lactate", "sodium ascorbate", "calcium ascorbate", "sodium carbonate",
  "sodium carbonates", "potassium carbonate", "ammonium carbonate", "ammonium carbonates", "fumaric acid",
  "tartaric acid", "acetic acid", "carbon dioxide", "nitrogen", "glucono delta lactone", "calcium sulphate",
  "calcium sulfate", "magnesium sulphate", "cream of tartar",
  "vitamins", "minerals", "vitamins and minerals", "iron", "reduced iron", "ferrous fumarate", "zinc", "zinc oxide",
  "folic acid", "niacin", "niacinamide", "riboflavin", "thiamine", "thiamin", "thiamine mononitrate",
  "pyridoxine", "vitamin a", "vitamin d", "vitamin d3", "vitamin b12", "vitamin b6", "calcium", "iodine",
  "beetroot", "beetroot powder", "beetroot extract", "paprika extract", "annatto", "curcumin", "spirulina",
  "carrot extract", "plant extracts", "caramelised sugar", "extract", "powder", "seasoning", "seasonings",
  "acid", "acidity", "regulator",
]);

/**
 * Words that introduce an additive class on labels. When one of these appears,
 * bare numbers in the same ingredient ("Preservative (211)") are read as codes.
 */
export const ADDITIVE_CLASS_WORDS = [
  "preservative", "preservatives", "colour", "colours", "color", "colors", "colouring", "coloring",
  "emulsifier", "emulsifiers", "stabiliser", "stabilisers", "stabilizer", "stabilizers", "thickener",
  "thickeners", "thickening agent", "gelling agent", "acidity regulator", "acidity regulators", "acid regulator",
  "antioxidant", "antioxidants", "flavour enhancer", "flavor enhancer", "flavour enhancers", "flavor enhancers",
  "raising agent", "raising agents", "leavening agent", "sweetener", "sweeteners", "humectant", "humectants",
  "firming agent", "anticaking agent", "anti caking agent", "anti-caking agent", "glazing agent", "acid",
  "bulking agent", "improver", "flour treatment agent", "sequestrant", "emulsifying salt", "emulsifying salts",
  "foaming agent", "class ii", "class 2", "dough conditioner", "dough conditioners", "flour improver",
  "dough improver", "bleaching agent", "carbonating agent", "propellant",
];
