type SeoGuideVisualLocale = "en" | "es";

export type SeoGuideVisual = {
  image: string;
  sourceUrl: string;
  credit: string;
  alt: Record<SeoGuideVisualLocale, string>;
  caption: Record<SeoGuideVisualLocale, string>;
  objectPosition?: string;
};

function wikimediaImage(fileName: string) {
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${fileName}?width=1600`;
}

function wikimediaSource(fileName: string) {
  return `https://commons.wikimedia.org/wiki/File:${fileName}`;
}

const baliVisual: SeoGuideVisual = {
  image: wikimediaImage("Rice_terraces,_Bali.jpg"),
  sourceUrl: wikimediaSource("Rice_terraces,_Bali.jpg"),
  credit: "Vyacheslav Argenberg / Wikimedia Commons",
  alt: {
    en: "Rice terraces in Bali with green hills and palm trees",
    es: "Terrazas de arroz en Bali con colinas verdes y palmeras",
  },
  caption: {
    en: "Rice terraces near Ubud, Bali",
    es: "Terrazas de arroz cerca de Ubud, Bali",
  },
  objectPosition: "center 52%",
};

const thailandVisual: SeoGuideVisual = {
  image: wikimediaImage("Maya_Bay,_Koh_Phi_Phi,_Krabi,_Thailand.jpg"),
  sourceUrl: wikimediaSource("Maya_Bay,_Koh_Phi_Phi,_Krabi,_Thailand.jpg"),
  credit: "Vyacheslav Argenberg / Wikimedia Commons",
  alt: {
    en: "Maya Bay in Thailand with turquoise water, white sand, and limestone cliffs",
    es: "Maya Bay en Tailandia con agua turquesa, arena blanca y acantilados",
  },
  caption: {
    en: "Maya Bay, Koh Phi Phi",
    es: "Maya Bay, Koh Phi Phi",
  },
  objectPosition: "center 56%",
};

const japanVisual: SeoGuideVisual = {
  image: wikimediaImage("Tokyo_Skytree.JPG"),
  sourceUrl: wikimediaSource("Tokyo_Skytree.JPG"),
  credit: "Tokumeigakarinoaoshima / Wikimedia Commons",
  alt: {
    en: "Tokyo Skytree rising above an urban street",
    es: "Tokyo Skytree sobre una calle urbana",
  },
  caption: {
    en: "Tokyo Skytree from the city streets",
    es: "Tokyo Skytree desde las calles de la ciudad",
  },
  objectPosition: "center 45%",
};

const visualBySlug: Record<string, SeoGuideVisual> = {
  "cost-of-living-bali": baliVisual,
  "is-bali-expensive": baliVisual,
  "budget-thailand-1-month": thailandVisual,
  "is-1000-euro-enough-thailand": thailandVisual,
  "budget-japan-1-month": japanVisual,
  "is-japan-expensive": japanVisual,
  "cost-of-living-lisbon": {
    image: wikimediaImage("Tram_28_Lisbon.jpg"),
    sourceUrl: wikimediaSource("Tram_28_Lisbon.jpg"),
    credit: "Romazur / Wikimedia Commons",
    alt: {
      en: "Yellow tram on a narrow Lisbon street",
      es: "Tranvía amarillo en una calle estrecha de Lisboa",
    },
    caption: {
      en: "Tram 28 in Alfama, Lisbon",
      es: "Tranvía 28 en Alfama, Lisboa",
    },
    objectPosition: "center 55%",
  },
  "cost-of-living-vietnam": {
    image: wikimediaImage("Floating_market,_Vietnam.jpg"),
    sourceUrl: wikimediaSource("Floating_market,_Vietnam.jpg"),
    credit: "Etsuma.W / Wikimedia Commons",
    alt: {
      en: "Fruit vendor at a floating market in Vietnam",
      es: "Vendedor de fruta en un mercado flotante de Vietnam",
    },
    caption: {
      en: "Floating market in Vietnam",
      es: "Mercado flotante en Vietnam",
    },
    objectPosition: "center 48%",
  },
  "cost-of-living-mexico-city": {
    image: wikimediaImage("Mexico_City_Reforma_Street.jpg"),
    sourceUrl: wikimediaSource("Mexico_City_Reforma_Street.jpg"),
    credit: "Nan Palmero / Wikimedia Commons",
    alt: {
      en: "Paseo de la Reforma in Mexico City at dusk",
      es: "Paseo de la Reforma en Ciudad de México al atardecer",
    },
    caption: {
      en: "Paseo de la Reforma, Mexico City",
      es: "Paseo de la Reforma, Ciudad de México",
    },
    objectPosition: "center 52%",
  },
  "cost-of-living-seoul": {
    image: wikimediaImage("Bukchon_Hanok_Village_01.jpg"),
    sourceUrl: wikimediaSource("Bukchon_Hanok_Village_01.jpg"),
    credit: "Bgag / Wikimedia Commons",
    alt: {
      en: "Traditional rooftops and streets in Bukchon Hanok Village, Seoul",
      es: "Tejados tradicionales y calles en Bukchon Hanok Village, Seúl",
    },
    caption: {
      en: "Bukchon Hanok Village, Seoul",
      es: "Bukchon Hanok Village, Seúl",
    },
    objectPosition: "center 52%",
  },
  "is-seoul-expensive": {
    image: wikimediaImage("Bukchon_Hanok_Village_01.jpg"),
    sourceUrl: wikimediaSource("Bukchon_Hanok_Village_01.jpg"),
    credit: "Bgag / Wikimedia Commons",
    alt: {
      en: "Traditional rooftops and streets in Bukchon Hanok Village, Seoul",
      es: "Tejados tradicionales y calles en Bukchon Hanok Village, Seúl",
    },
    caption: {
      en: "Bukchon Hanok Village, Seoul",
      es: "Bukchon Hanok Village, Seúl",
    },
    objectPosition: "center 52%",
  },
  "cost-of-living-taiwan": {
    image: wikimediaImage("Taipei_skyline_from_Elephant_Mountain.jpg"),
    sourceUrl: wikimediaSource("Taipei_skyline_from_Elephant_Mountain.jpg"),
    credit: "Mondoman712 / Wikimedia Commons",
    alt: {
      en: "Taipei skyline with Taipei 101 viewed from Elephant Mountain",
      es: "Skyline de Taipei con Taipei 101 desde Elephant Mountain",
    },
    caption: {
      en: "Taipei skyline from Elephant Mountain",
      es: "Skyline de Taipei desde Elephant Mountain",
    },
    objectPosition: "center 50%",
  },
  "is-taiwan-expensive": {
    image: wikimediaImage("Taipei_skyline_from_Elephant_Mountain.jpg"),
    sourceUrl: wikimediaSource("Taipei_skyline_from_Elephant_Mountain.jpg"),
    credit: "Mondoman712 / Wikimedia Commons",
    alt: {
      en: "Taipei skyline with Taipei 101 viewed from Elephant Mountain",
      es: "Skyline de Taipei con Taipei 101 desde Elephant Mountain",
    },
    caption: {
      en: "Taipei skyline from Elephant Mountain",
      es: "Skyline de Taipei desde Elephant Mountain",
    },
    objectPosition: "center 50%",
  },
  "budget-colombia-1-month": {
    image: wikimediaImage("Cartagena-Colombia.jpg"),
    sourceUrl: wikimediaSource("Cartagena-Colombia.jpg"),
    credit: "pratiproy / Wikimedia Commons",
    alt: {
      en: "Cartagena skyline and coastline in Colombia",
      es: "Costa y skyline de Cartagena en Colombia",
    },
    caption: {
      en: "Cartagena, Colombia",
      es: "Cartagena, Colombia",
    },
    objectPosition: "center 56%",
  },
};

const fallbackVisual: SeoGuideVisual = {
  image: wikimediaImage("Tram_28_Lisbon.jpg"),
  sourceUrl: wikimediaSource("Tram_28_Lisbon.jpg"),
  credit: "Romazur / Wikimedia Commons",
  alt: {
    en: "Travel street scene with local transport",
    es: "Escena de viaje con transporte local",
  },
  caption: {
    en: "A real-world travel budget starts on the street",
    es: "Un presupuesto real empieza en la calle",
  },
  objectPosition: "center 55%",
};

export function getSeoGuideVisual(slug: string) {
  return visualBySlug[slug] ?? fallbackVisual;
}
