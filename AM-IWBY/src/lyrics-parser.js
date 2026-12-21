import fs from "node:fs";

const KNOWN_SECTIONS = new Set(["verse", "pre-chorus", "chorus", "outro", "bridge", "intro"]);

/**
 * Normalize a section label from the lyrics file into a consistent lowercase key.
 */
export function normalizeSectionName(rawLine) {
  const cleaned = rawLine
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, "")
    .replace(/:$/, "")
    .replace(/\s+/g, "-");
  return KNOWN_SECTIONS.has(cleaned) ? cleaned : null;
}

/**
 * Split an outro or vocal line into main text and optional trailing parenthetical echo.
 */
export function splitCallAndResponse(text) {
  const trimmed = text.trim();
  if (trimmed.startsWith("(") && trimmed.endsWith(")")) {
    return {
      lead: "",
      echo: trimmed.slice(1, -1).trim(),
      isEchoOnly: true
    };
  }
  const match = trimmed.match(/^(.*?)\s*\(([^()]+)\)\s*$/);
  if (match && match[1].trim().length > 0) {
    return {
      lead: match[1].trim(),
      echo: match[2].trim(),
      isEchoOnly: false
    };
  }
  return {
    lead: trimmed,
    echo: "",
    isEchoOnly: false
  };
}

/**
 * Read the plain-text lyrics file and group every line under its section and occurrence count.
 */
export function parseLyricsFile(lyricsPath) {
  if (!lyricsPath || !fs.existsSync(lyricsPath)) {
    throw new Error(`Lyrics file not found: ${lyricsPath}`);
  }
  const raw = fs.readFileSync(lyricsPath, "utf8").replace(/^\uFEFF/, "");
  const rawLines = raw.split(/\r?\n/);

  const sections = [];
  const occurrenceCounts = new Map();
  let current = null;

  for (const line of rawLines) {
    const trimmed = line.trim();
    if (!trimmed) {
      continue;
    }
    const sectionKey = normalizeSectionName(trimmed);
    if (sectionKey) {
      const nextOccurrence = (occurrenceCounts.get(sectionKey) || 0) + 1;
      occurrenceCounts.set(sectionKey, nextOccurrence);
      current = {
        section: sectionKey,
        occurrence: nextOccurrence,
        lines: []
      };
      sections.push(current);
      continue;
    }
    if (!current) {
      current = {
        section: "intro",
        occurrence: 1,
        lines: []
      };
      sections.push(current);
    }
    const parsedParts = splitCallAndResponse(trimmed);
    current.lines.push({
      lineIndex: current.lines.length,
      text: trimmed,
      lead: parsedParts.lead,
      echo: parsedParts.echo,
      isEchoOnly: parsedParts.isEchoOnly
    });
  }

  return {
    sections,
    occurrenceCounts: Object.fromEntries(occurrenceCounts.entries())
  };
}

/**
 * Find one specific section entry by name and 1-based occurrence number.
 */
export function findSectionBlock(parsedLyrics, sectionName, occurrence = 1) {
  const matches = parsedLyrics.sections.filter((item) => item.section === sectionName);
  if (matches.length === 0) {
    throw new Error(`Section "${sectionName}" was not found in the lyrics file.`);
  }
  const exact = matches.find((item) => item.occurrence === occurrence);
  return exact || matches[matches.length - 1];
}

/**
 * Build runtime caption objects by joining timing entries with lines read from the lyrics file.
 */
export function resolveTimedCaptions(parsedLyrics, timingsConfig) {
  const clipStart = timingsConfig.audioRange.startSec;
  const resolved = [];

  for (const entry of timingsConfig.captions) {
    const block = findSectionBlock(parsedLyrics, entry.section, entry.occurrence);
    const lineObj = block.lines[entry.lineIndex];
    if (!lineObj) {
      continue;
    }
    const startClipSec = entry.startSec - clipStart;
    const endClipSec = entry.endSec - clipStart;
    if (endClipSec <= 0) {
      continue;
    }
    resolved.push({
      id: entry.id,
      section: entry.section,
      occurrence: entry.occurrence,
      lineIndex: entry.lineIndex,
      text: lineObj.text,
      lead: lineObj.lead,
      echo: lineObj.echo,
      isEchoOnly: lineObj.isEchoOnly,
      startSec: Math.max(0, startClipSec),
      endSec: Math.max(0.1, endClipSec),
      echoOffsetRatio: typeof entry.echoOffsetRatio === "number" ? entry.echoOffsetRatio : 0.45
    });
  }

  return resolved.sort((a, b) => a.startSec - b.startSec);
}
