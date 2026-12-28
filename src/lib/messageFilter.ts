import {
  DataSet,
  englishDataset,
  englishRecommendedTransformers,
  pattern,
  RegExpMatcher,
} from "obscenity";

// Strong abuse the standard English list doesn't cover.
const EXTRA_PATTERNS = [
  pattern`|kys|`,
  pattern`|kill yourself|`,
  pattern`|kill your self|`,
  pattern`|kill urself|`,
];

// Harmless phrases the standard list would catch.
const HARMLESS = [
  "cockpit",
  "shiitake",
  "mishit",
  "pussycat",
  "moby dick",
  "fire retardant",
  "flame retardant",
  "chink in the armor",
  "chink in the armour",
];

const dataset = new DataSet<{ originalWord: string }>()
  .addAll(englishDataset)
  // Too common in harmless questions to count as abuse on its own.
  .removePhrasesIf((phrase) => phrase.metadata?.originalWord === "sex");
for (const extra of EXTRA_PATTERNS) {
  dataset.addPhrase((phrase) => phrase.addPattern(extra));
}
const { blacklistedTerms, whitelistedTerms = [] } = dataset.build();

const matcher = new RegExpMatcher({
  ...englishRecommendedTransformers,
  blacklistedTerms,
  whitelistedTerms: [...whitelistedTerms, ...HARMLESS],
});

/** Word-based and English only, so it will miss some abuse. */
export function isAbusive(content: string): boolean {
  // NFKC turns styled Unicode letters into plain ones.
  return matcher.hasMatch(content.normalize("NFKC"));
}
