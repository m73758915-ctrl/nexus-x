export interface Flashcard {
  id: string;
  front: string;
  back: string;
  known: boolean;
}

const SPLITTERS = [/\s+—\s+/u, /\s+–\s+/u, /\s+-\s+/u, /\s*\t\s*/u, /\s*=\s*/u, /\s*:\s*/u];

/**
 * Turns pasted study lines into cards. One card per line, split on the first
 * dash, tab, equals or colon. A line without a separator is skipped rather
 * than turned into a made-up card.
 */
export function parseCards(source: string): { cards: Flashcard[]; skipped: number } {
  const lines = source.split(/\r?\n/u);
  const cards: Flashcard[] = [];
  let skipped = 0;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    let front = "";
    let back = "";

    for (const splitter of SPLITTERS) {
      const match = splitter.exec(trimmed);
      if (match && match.index > 0 && match.index < trimmed.length - 1) {
        front = trimmed.slice(0, match.index).trim();
        back = trimmed.slice(match.index + match[0].length).trim();
        break;
      }
    }

    if (!front || !back) {
      skipped += 1;
      continue;
    }

    cards.push({
      id: `c${cards.length}-${front.length}-${back.length}`,
      front: front.slice(0, 900),
      back: back.slice(0, 2000),
      known: false,
    });
  }

  return { cards, skipped };
}

export const ACADEMY_STORAGE_KEY = "nexus-academy-v1";
