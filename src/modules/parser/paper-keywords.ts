const KEYWORD_LINE_PATTERN =
  /^(keywords?|index terms?|关键词|关键字)\s*[:：]\s*(.+)$/iu;

const EN_STOPWORDS = new Set([
  "a",
  "an",
  "and",
  "as",
  "at",
  "by",
  "for",
  "from",
  "in",
  "into",
  "is",
  "of",
  "on",
  "or",
  "that",
  "the",
  "this",
  "to",
  "via",
  "with",
]);

const GENERIC_TERMS = new Set([
  "analysis",
  "approach",
  "conclusion",
  "discussion",
  "method",
  "methods",
  "paper",
  "result",
  "results",
  "study",
  "system",
  "work",
]);

const DOMAIN_TERMS = [
  "anode",
  "battery",
  "catalysis",
  "catalyst",
  "cathode",
  "cluster",
  "electrolyte",
  "engineering",
  "interface",
  "reaction",
  "separator",
  "stability",
  "transesterification",
  "zinc",
];

function uniqueKeywords(keywords: string[]): string[] {
  const seen = new Set<string>();
  return keywords.filter((keyword) => {
    const normalized = keyword.toLowerCase();
    if (!normalized || seen.has(normalized)) {
      return false;
    }
    seen.add(normalized);
    return true;
  });
}

function normalizeKeyword(keyword: string): string {
  return keyword
    .replace(/\s+/g, " ")
    .replace(/^[,，;；:：•·\-\s]+|[,，;；:：•·\-\s]+$/gu, "")
    .trim();
}

function splitKeywordText(text: string): string[] {
  return text
    .split(/[;；|/]/)
    .flatMap((part) => part.split(/\s*[•·]\s*/))
    .map(normalizeKeyword)
    .filter((keyword) => keyword.length >= 2);
}

function extractEnglishPhrases(text: string): string[] {
  const tokens =
    text.match(/[A-Za-z][A-Za-z0-9+-]*/g)?.map((token) => token.trim()) || [];
  const phrases: string[] = [];

  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (EN_STOPWORDS.has(token.toLowerCase())) {
      continue;
    }

    for (let size = 3; size >= 1; size -= 1) {
      const slice = tokens.slice(index, index + size);
      if (
        slice.length !== size ||
        slice.some((part) => EN_STOPWORDS.has(part.toLowerCase()))
      ) {
        continue;
      }
      phrases.push(slice.join(" ").toLowerCase());
    }
  }

  return phrases;
}

function extractChinesePhrases(text: string): string[] {
  const candidates: string[] = [];
  const chunks = text.match(/[\u4e00-\u9fff]{2,18}/gu) || [];
  const endings = [
    "电池",
    "锌离子",
    "电解液",
    "负极",
    "正极",
    "界面",
    "催化",
    "材料",
    "机理",
    "结构",
    "性能",
    "改性",
    "添加剂",
    "缓蚀剂",
    "隔膜",
  ];

  for (const chunk of chunks) {
    for (const ending of endings) {
      const matchIndex = chunk.indexOf(ending);
      if (matchIndex < 0) {
        continue;
      }
      const phrase = normalizeKeyword(
        chunk.slice(0, matchIndex + ending.length),
      );
      if (phrase.length >= ending.length + 2) {
        candidates.push(phrase);
      } else {
        candidates.push(ending);
      }
    }
  }

  return candidates;
}

function compactEnglishPhrase(phrase: string): string {
  const tokens = phrase.split(/\s+/).filter(Boolean);
  if (tokens.length <= 2) {
    return phrase;
  }

  const bigramHeads = new Set([
    "anode",
    "battery",
    "cathode",
    "electrolyte",
    "engineering",
    "interface",
    "reaction",
    "separator",
    "stability",
  ]);
  const trigramHeads = new Set(["cluster"]);

  for (let index = tokens.length - 1; index >= 0; index -= 1) {
    const head = tokens[index].toLowerCase();
    if (bigramHeads.has(head) && index > 0) {
      return `${tokens[index - 1]} ${tokens[index]}`.toLowerCase();
    }
    if (trigramHeads.has(head) && index > 1) {
      return `${tokens[index - 2]} ${tokens[index - 1]} ${tokens[index]}`.toLowerCase();
    }
  }

  return phrase;
}

export function extractKeywordsFromKeywordLine(text: string): string[] {
  const match = text.match(KEYWORD_LINE_PATTERN);
  if (!match) {
    return [];
  }
  return uniqueKeywords(splitKeywordText(match[2]));
}

export function resolvePaperKeywords(options: {
  title?: string;
  explicitKeywords?: string[];
  abstractText?: string;
  tags?: string[];
  max?: number;
}): string[] {
  const explicitKeywords = uniqueKeywords(
    (options.explicitKeywords || []).map(normalizeKeyword).filter(Boolean),
  );
  if (explicitKeywords.length) {
    return explicitKeywords.slice(0, options.max || 6);
  }

  const sourceText = [options.title, options.abstractText]
    .filter(Boolean)
    .join(" ");
  const scores = new Map<string, number>();

  for (const phrase of extractEnglishPhrases(options.title || "")) {
    const compacted = compactEnglishPhrase(phrase);
    scores.set(compacted, (scores.get(compacted) || 0) + 6);
  }
  for (const phrase of extractEnglishPhrases(sourceText)) {
    const compacted = compactEnglishPhrase(phrase);
    scores.set(compacted, (scores.get(compacted) || 0) + 2);
  }
  for (const phrase of extractChinesePhrases(options.title || "")) {
    scores.set(phrase, (scores.get(phrase) || 0) + 6);
  }
  for (const phrase of extractChinesePhrases(sourceText)) {
    scores.set(phrase, (scores.get(phrase) || 0) + 2);
  }

  const tagSet = new Set((options.tags || []).map((tag) => tag.toLowerCase()));
  return [...scores.entries()]
    .filter(([phrase]) => phrase.length >= 3)
    .map(([phrase, score]) => {
      const tokens = phrase.split(/\s+/);
      const hasDomainTerm = DOMAIN_TERMS.some((term) => phrase.includes(term));
      const genericLead = GENERIC_TERMS.has(tokens[0] || "");
      const genericTail = GENERIC_TERMS.has(tokens[tokens.length - 1] || "");

      return [
        phrase,
        score +
          (hasDomainTerm ? 3 : 0) -
          (genericLead ? 4 : 0) -
          (genericTail ? 4 : 0),
      ] as const;
    })
    .filter(([phrase, score]) => score > 0 && phrase.split(/\s+/).length <= 3)
    .filter(([phrase]) => !tagSet.has(phrase.toLowerCase()))
    .sort((left, right) => {
      const scoreDelta = right[1] - left[1];
      if (scoreDelta !== 0) {
        return scoreDelta;
      }

      const leftTokenDelta = Math.abs(left[0].split(/\s+/).length - 2);
      const rightTokenDelta = Math.abs(right[0].split(/\s+/).length - 2);
      if (leftTokenDelta !== rightTokenDelta) {
        return leftTokenDelta - rightTokenDelta;
      }

      return right[0].length - left[0].length;
    })
    .filter(([phrase, score], index, all) => {
      const lower = phrase.toLowerCase();
      return !all.some(([otherPhrase, otherScore], otherIndex) => {
        if (otherIndex === index || otherScore < score) {
          return false;
        }
        return (
          otherPhrase.toLowerCase().includes(lower) &&
          otherPhrase.length > phrase.length
        );
      });
    })
    .map(([phrase]) => phrase)
    .slice(0, options.max || 6);
}
