type OcrElement = { text: string; confidence?: number | null };
type OcrLine = { text: string; elements: OcrElement[] };
type OcrBlock = { text: string; lines: OcrLine[] };

export type ParsedItem = {
  name: string;
  price: number;
  confidence: number;
};

// 末尾の金額パターン（¥398, 398円, 1,234 など）
const PRICE_SUFFIX_RE = /[¥￥]?\s*([\d,]{2,6})\s*(?:円|税込|税抜)?\s*$/;

function extractPrice(text: string): { price: number; nameEnd: number } | null {
  const match = text.match(PRICE_SUFFIX_RE);
  if (!match) return null;
  const price = parseInt(match[1].replace(/,/g, ''), 10);
  if (isNaN(price) || price < 10 || price > 99999) return null;
  const matchStart = text.lastIndexOf(match[0].trimEnd());
  return { price, nameEnd: matchStart };
}

function lineConfidence(line: OcrLine): number {
  const vals = line.elements
    .map((e) => e.confidence)
    .filter((c): c is number => typeof c === 'number' && c > 0);
  return vals.length > 0 ? Math.min(...vals) : 1.0;
}

// 数字や記号だけの行はスキップ
const NOISE_RE = /^[\d\s¥￥*×÷+\-=.,/:|()（）\[\]【】※◆●▲□■〒\t]+$/;

export function parseOcrResult(blocks: OcrBlock[]): ParsedItem[] {
  const items: ParsedItem[] = [];

  for (const block of blocks) {
    for (const line of block.lines) {
      const text = line.text.trim();
      if (!text || text.length < 2 || NOISE_RE.test(text)) continue;

      const parsed = extractPrice(text);
      if (!parsed) continue;

      const name = text.slice(0, parsed.nameEnd).trim().replace(/\s+/g, ' ');
      if (!name || name.length < 1 || NOISE_RE.test(name)) continue;

      items.push({
        name,
        price: parsed.price,
        confidence: lineConfidence(line),
      });
    }
  }

  return items;
}
