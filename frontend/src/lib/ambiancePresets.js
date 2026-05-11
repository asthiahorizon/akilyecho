// Pré-définis d'ambiance audio Akily Echo (URLs publiques CDN Emergent)
// hint = lucide-react icon name (rendered in monochrome)
export const AMBIANCE_PRESETS = [
  {
    id: "nature",
    label_fr: "Nature", label_en: "Nature", label_de: "Natur", label_it: "Natura", label_es: "Naturaleza",
    hint: "Leaf",
    url: "https://customer-assets.emergentagent.com/job_auralia-preview/artifacts/lkiy1cvw_Nature.mp3",
  },
  {
    id: "village",
    label_fr: "Village", label_en: "Village", label_de: "Dorf", label_it: "Borgo", label_es: "Pueblo",
    hint: "Home",
    url: "https://customer-assets.emergentagent.com/job_auralia-preview/artifacts/myymlgf5_Village.mp3",
  },
  {
    id: "adventure",
    label_fr: "Aventure", label_en: "Adventure", label_de: "Abenteuer", label_it: "Avventura", label_es: "Aventura",
    hint: "Compass",
    url: "https://customer-assets.emergentagent.com/job_auralia-preview/artifacts/gxhs1mxs_Adventure.mp3",
  },
  {
    id: "contemplative",
    label_fr: "Contemplatif", label_en: "Contemplative", label_de: "Besinnlich", label_it: "Contemplativo", label_es: "Contemplativo",
    hint: "Moon",
    url: "https://customer-assets.emergentagent.com/job_auralia-preview/artifacts/sva1hvsj_Meditative.mp3",
  },
];

export function presetLabel(preset, lang) {
  return preset[`label_${lang}`] || preset.label_en || preset.id;
}

export function isPresetUrl(url) {
  if (!url) return false;
  return AMBIANCE_PRESETS.some(p => p.url === url);
}

export function getPresetByUrl(url) {
  return AMBIANCE_PRESETS.find(p => p.url === url) || null;
}
