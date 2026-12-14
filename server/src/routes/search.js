import { Router } from "express";
import { pool } from "../db/pool.js";

const router = Router();
const knownTerms = [
  { field: "category", value: "Abstract", aliases: ["abstract"] },
  { field: "category", value: "Landscape", aliases: ["landscape", "scenery"] },
  { field: "category", value: "Flower", aliases: ["flower", "flowers", "floral", "botanical"] },
  { field: "category", value: "Nature", aliases: ["nature", "natural"] },
  { field: "category", value: "Figurative", aliases: ["figurative", "figure", "portrait", "portraits"] },
  { field: "category", value: "Religious", aliases: ["religious", "sacred", "spiritual"] },
  { field: "medium", value: "Oil", aliases: ["oil", "oils", "oil paint", "oil painting"] },
  { field: "medium", value: "Acrylic", aliases: ["acrylic", "acrylic paint", "acrylic painting"] },
  {
    field: "medium",
    value: "Watercolour",
    aliases: ["watercolour", "watercolor", "water colour", "water color"],
  },
  { field: "surface", value: "Canvas", aliases: ["canvas"] },
  { field: "surface", value: "Paper", aliases: ["paper"] },
  { field: "surface", value: "Wood", aliases: ["wood", "wooden"] },
  { field: "color", value: "blue", aliases: ["blue"] },
  { field: "color", value: "red", aliases: ["red"] },
  { field: "color", value: "green", aliases: ["green"] },
  { field: "color", value: "yellow", aliases: ["yellow"] },
  { field: "color", value: "gold", aliases: ["gold", "golden"] },
  { field: "color", value: "purple", aliases: ["purple", "violet"] },
  { field: "color", value: "orange", aliases: ["orange"] },
  { field: "color", value: "brown", aliases: ["brown"] },
  { field: "color", value: "black", aliases: ["black"] },
  { field: "color", value: "white", aliases: ["white"] },
  { field: "color", value: "pink", aliases: ["pink"] },
  { field: "color", value: "gray", aliases: ["gray", "grey"] },
  { field: "color", value: "teal", aliases: ["teal", "turquoise"] },
  { field: "color", values: ["red", "orange", "yellow", "gold"], aliases: ["warm colors", "warm colours", "warm"] },
  { field: "color", values: ["blue", "green", "teal", "purple"], aliases: ["cool colors", "cool colours", "cool"] },
  { field: "style", value: "Modernism", aliases: ["modern", "modernist", "modernism"] },
];
const stopWords = new Set([
  "a", "an", "and", "about", "are", "art", "artwork", "artworks", "at", "but", "by",
  "color", "colors", "colour", "colours", "featuring", "find", "for", "from", "gallery",
  "has", "have", "in", "is", "like", "made", "master", "masters", "me", "more", "my",
  "nice", "of", "on", "or", "painting", "paintings", "piece", "pieces", "picture",
  "pictures", "please", "show", "some", "something", "style", "styles", "that", "the",
  "theme", "themes", "using", "wall", "want", "with", "work", "works",
]);
const singularTokens = new Map([
  ["mountains", "mountain"],
  ["trees", "tree"],
  ["boats", "boat"],
  ["clouds", "cloud"],
  ["seascapes", "seascape"],
  ["coastal", "seascape"],
  ["landscapes", "landscape"],
  ["rivers", "river"],
  ["sunset", "twilight"],
]);
const negationWords = new Set(["exclude", "excluding", "no", "not", "without"]);

function normalize(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function phraseEntries(terms) {
  return terms
    .flatMap((term) => term.aliases.map((alias) => ({
      ...term,
      words: normalize(alias).split(" ").filter(Boolean),
      alias,
    })))
    .sort((left, right) => right.words.length - left.words.length);
}

function collectExactMatches(tokens, entries, occupied) {
  const matches = [];
  for (const entry of entries) {
    for (let start = 0; start <= tokens.length - entry.words.length; start += 1) {
      const positions = entry.words.map((_word, offset) => start + offset);
      if (positions.some((position) => occupied.has(position))) continue;
      if (!entry.words.every((word, offset) => tokens[start + offset] === word)) continue;

      const negated = start > 0 && negationWords.has(tokens[start - 1]);
      positions.forEach((position) => occupied.add(position));
      if (negated) occupied.add(start - 1);
      matches.push({ ...entry, negated });
      start += entry.words.length - 1;
    }
  }
  return matches;
}

function editDistanceIsOne(left, right) {
  if (left === right || Math.abs(left.length - right.length) > 1) return false;
  if (left.length === right.length) {
    const differences = [];
    for (let index = 0; index < left.length; index += 1) {
      if (left[index] !== right[index]) differences.push(index);
    }
    if (differences.length === 1) return true;
    return differences.length === 2
      && differences[1] === differences[0] + 1
      && left[differences[0]] === right[differences[1]]
      && left[differences[1]] === right[differences[0]];
  }

  const shorter = left.length < right.length ? left : right;
  const longer = left.length < right.length ? right : left;
  let shortIndex = 0;
  let longIndex = 0;
  let skipped = false;
  while (shortIndex < shorter.length && longIndex < longer.length) {
    if (shorter[shortIndex] === longer[longIndex]) {
      shortIndex += 1;
      longIndex += 1;
    } else if (skipped) {
      return false;
    } else {
      skipped = true;
      longIndex += 1;
    }
  }
  return true;
}

function collectTypoMatches(tokens, entries, occupied) {
  const matches = [];
  const singleWordEntries = entries.filter((entry) => entry.words.length === 1);
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (occupied.has(index) || token.length < 6) continue;

    const candidates = new Map();
    for (const entry of singleWordEntries) {
      if (entry.words[0].length < 6 || !editDistanceIsOne(token, entry.words[0])) continue;
      candidates.set(`${entry.field}:${entry.value}`, entry);
    }
    if (candidates.size !== 1) continue;

    const entry = candidates.values().next().value;
    const negated = index > 0 && negationWords.has(tokens[index - 1]);
    occupied.add(index);
    if (negated) occupied.add(index - 1);
    matches.push({ ...entry, negated, correction: { from: token, to: entry.value } });
  }
  return matches;
}

router.post("/parse", async (request, response, next) => {
  const rawQuery = typeof request.body?.query === "string" ? request.body.query.trim() : "";
  const query = rawQuery.replace(/<[^>]*>/g, " ").replace(/[<>]/g, "").replace(/\s+/g, " ").trim();
  if (!query || query.length > 200) {
    return response.status(400).json({ error: "Enter a search phrase between 1 and 200 characters." });
  }

  try {
    const { rows } = await pool.query(
      "SELECT DISTINCT style FROM paintings WHERE style IS NOT NULL ORDER BY style",
    );
    const dynamicStyles = rows
      .map((row) => row.style)
      .filter((style) => !knownTerms.some(
        (term) => term.field === "category" && normalize(term.value) === normalize(style),
      ))
      .map((style) => ({ field: "style", value: style, aliases: [style] }));
    const entries = phraseEntries([...knownTerms, ...dynamicStyles]);
    const tokens = normalize(query).split(" ").filter(Boolean);
    const occupied = new Set();
    const matches = collectExactMatches(tokens, entries, occupied);
    const typoMatches = collectTypoMatches(tokens, entries, occupied);
    matches.push(...typoMatches);

    const filters = {
      category: [],
      color: [],
      medium: [],
      style: [],
      surface: [],
    };
    const exclusions = new Map();
    const corrections = [];
    for (const match of matches) {
      if (match.correction) corrections.push(match.correction);
      const matchValues = match.values || [match.value];
      for (const value of matchValues) {
        if (match.negated) {
          if (!exclusions.has(match.field)) exclusions.set(match.field, new Set());
          exclusions.get(match.field).add(value);
        } else if (!filters[match.field].includes(value)) {
          filters[match.field].push(value);
        }
      }
    }

    const warnings = [];
    for (const [field, excludedValues] of exclusions) {
      const conflicts = filters[field].filter((value) => excludedValues.has(value));
      if (conflicts.length) {
        filters[field] = filters[field].filter((value) => !excludedValues.has(value));
        warnings.push(`The query both included and excluded ${conflicts.join(", ")}; that filter was removed.`);
      }
      if (excludedValues.size > conflicts.length) {
        warnings.push(`Exclusions are not supported yet; other positive filters were kept.`);
      }
    }

    const text = [...new Set(
      tokens
        .filter((token, index) => !occupied.has(index) && !stopWords.has(token))
        .map((token) => singularTokens.get(token) || token),
    )].join(" ");
    if (text.length > 100) {
      return response.status(400).json({
        error: "Shorten the search phrase or use the filters for more specific details.",
      });
    }
    if (!text && !Object.values(filters).some((values) => values.length)) {
      const guidance = warnings.length ? `${warnings.join(" ")} ` : "";
      return response.status(400).json({
        error: `${guidance}Add a positive filter or keyword, such as a style, colour, medium, or subject.`,
      });
    }
    return response.json({ query, text, filters, corrections, warnings });
  } catch (error) {
    return next(error);
  }
});

export default router;
