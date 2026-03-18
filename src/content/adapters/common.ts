import type {
  ExtractedPurchaseRecord,
  OrderPageKind,
  PurchasePlatform,
  PurchaseStatus,
} from '../../shared/models/purchase';
import { includesNormalizedText, normalizeWhitespace } from '../../shared/utils/string';
import type { PlatformAdapter } from './types';

type PageSignalConfig = {
  urlHints: string[];
  textSignals: string[];
  containerSelectors: string[];
  minSignals?: number;
  minContainerCount?: number;
};

type HeuristicAdapterConfig = {
  platform: PurchasePlatform;
  hosts: string[];
  success: PageSignalConfig;
  history: PageSignalConfig;
  orderSelectors: string[];
  productSelectors: string[];
  productLinkSelectors: string[];
  imageSelectors: string[];
  shopLabels?: string[];
  orderIdLabels?: string[];
  dateLabels?: string[];
  totalLabels?: string[];
  priceLabels?: string[];
  quantityLabels?: string[];
};

const defaultOrderIdLabels = ['訂單編號', '訂單號碼', '交易編號', '訂購編號'];
const defaultDateLabels = ['下單日期', '訂單日期', '訂購日期', '建立時間', '訂單時間'];
const defaultTotalLabels = ['總額', '合計', '實付金額', '訂單總額', '付款金額'];
const defaultPriceLabels = ['單價', '價格', '售價', '商品金額'];
const defaultQuantityLabels = ['數量', '件數'];
const defaultShopLabels = ['商店', '賣場', '店家', '商家', '品牌'];
const returnedSignals = ['已退貨', '退貨完成', '已退款', '退款完成'];

function rawTextOf(node: ParentNode | null | undefined): string {
  if (!node) {
    return '';
  }

  const text = node instanceof HTMLElement ? node.innerText || node.textContent : node.textContent;
  return text ?? '';
}

function textOf(node: ParentNode | null | undefined): string {
  return normalizeWhitespace(rawTextOf(node));
}

function textLinesOf(node: ParentNode | null | undefined): string[] {
  return rawTextOf(node)
    .split(/\n+/)
    .map((line) => normalizeWhitespace(line))
    .filter(Boolean);
}

function absoluteUrl(candidate: string, baseUrl: URL): string {
  try {
    return new URL(candidate, baseUrl).toString();
  } catch {
    return candidate;
  }
}

function queryFirstText(root: ParentNode, selectors: string[]): string | undefined {
  const candidates: string[] = [];

  for (const selector of selectors) {
    for (const match of root.querySelectorAll<HTMLElement>(selector)) {
      const text = textOf(match);
      if (text) {
        candidates.push(text);
      }
    }
  }

  return candidates.sort((left, right) => left.length - right.length)[0];
}

function queryFirstAttribute(root: ParentNode, selectors: string[], attribute: string, baseUrl: URL): string | undefined {
  for (const selector of selectors) {
    const match = root.querySelector<HTMLElement>(selector);
    const value = match?.getAttribute(attribute);
    const normalized = value ? normalizeWhitespace(value) : '';

    if (normalized) {
      return absoluteUrl(normalized, baseUrl);
    }
  }

  return undefined;
}

function extractLabeledValue(lines: string[], labels: string[], pattern: string): string | undefined {
  for (const label of labels) {
    const matcher = new RegExp(`${label}\\s*[:：]?\\s*(${pattern})`, 'i');

    for (const line of lines) {
      const matched = line.match(matcher);

      if (matched?.[1]) {
        return normalizeWhitespace(matched[1]);
      }
    }
  }

  return undefined;
}

function parseMoney(text: string): number | undefined {
  const matched =
    text.match(/(?:NT\$|NTD|TWD|\$)\s*([\d,]+)/i) ??
    text.match(/(?:金額|總額|合計|單價|價格|售價)\s*[:：]?\s*([\d,]+)/i) ??
    text.match(/([\d,]{2,})\s*元/);

  if (!matched?.[1]) {
    return undefined;
  }

  const parsed = Number(matched[1].replaceAll(',', ''));
  return Number.isFinite(parsed) ? parsed : undefined;
}

function parseQuantity(text: string): number | undefined {
  const matched =
    text.match(/數量\s*[:：]?\s*(\d+)/i) ??
    text.match(/件數\s*[:：]?\s*(\d+)/i) ??
    text.match(/[xX×]\s*(\d+)/) ??
    text.match(/共\s*(\d+)\s*件/);

  if (!matched?.[1]) {
    return undefined;
  }

  const parsed = Number(matched[1]);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function extractDate(lines: string[], labels: string[]): string | undefined {
  const labeled = extractLabeledValue(
    lines,
    labels,
    '\\d{2,4}[/. -]\\d{1,2}[/. -]\\d{1,2}(?:\\s+\\d{1,2}:\\d{2}(?::\\d{2})?)?',
  );
  if (labeled) {
    return labeled;
  }

  for (const line of lines) {
    const fallback = line.match(/\d{2,4}[/. -]\d{1,2}[/. -]\d{1,2}(?:\s+\d{1,2}:\d{2}(?::\d{2})?)?/);
    if (fallback?.[0]) {
      return normalizeWhitespace(fallback[0]);
    }
  }

  return undefined;
}

function extractOrderId(lines: string[], labels: string[]): string | undefined {
  const labeled = extractLabeledValue(lines, labels, '[A-Za-z0-9-]{4,}');
  if (labeled) {
    return labeled;
  }

  for (const line of lines) {
    const fallback = line.match(/(?:訂單(?:編號|號碼)?|交易編號)\s*[:：]?\s*([A-Za-z0-9-]{4,})/i);
    if (fallback?.[1]) {
      return normalizeWhitespace(fallback[1]);
    }
  }

  return undefined;
}

function extractMoneyByLabels(lines: string[], labels: string[]): number | undefined {
  for (const line of lines) {
    for (const label of labels) {
      if (!line.includes(label)) {
        continue;
      }

      const matcher = new RegExp(`${label}\\s*[:：]?\\s*((?:NT\\$|NTD|TWD|\\$)?\\s*[\\d,]+)`, 'i');
      const matched = line.match(matcher);
      const amount = matched?.[1] ? parseMoney(matched[1]) : parseMoney(line);

      if (amount !== undefined) {
        return amount;
      }
    }
  }

  return undefined;
}

function extractQuantityByLabels(lines: string[], labels: string[]): number | undefined {
  for (const line of lines) {
    if (!labels.some((label) => line.includes(label))) {
      continue;
    }

    const parsed = parseQuantity(line);
    if (parsed !== undefined) {
      return parsed;
    }
  }

  return undefined;
}

function firstMoneyInLines(lines: string[]): number | undefined {
  for (const line of lines) {
    const amount = parseMoney(line);
    if (amount !== undefined) {
      return amount;
    }
  }

  return undefined;
}

function isLikelyProductName(text: string): boolean {
  if (text.length < 4 || text.length > 120) {
    return false;
  }

  if (parseMoney(text) !== undefined) {
    return false;
  }

  if (/^(訂單|總額|合計|金額|數量|日期|狀態|訂購|付款|配送|物流)/.test(text)) {
    return false;
  }

  return true;
}

function guessProductName(root: ParentNode, selectors: string[], lines: string[]): string | undefined {
  const directTexts = selectors
    .flatMap((selector) =>
      Array.from(root.querySelectorAll<HTMLElement>(selector)).map((element) => textOf(element)),
    )
    .map((text) => normalizeWhitespace(text))
    .filter(Boolean)
    .filter(isLikelyProductName)
    .sort((left, right) => left.length - right.length);

  if (directTexts.length > 0) {
    return directTexts[0];
  }

  return lines.find(isLikelyProductName);
}

function elementDepth(element: Element): number {
  let depth = 0;
  let current: Element | null = element;

  while (current) {
    depth += 1;
    current = current.parentElement;
  }

  return depth;
}

function collectCandidateContainers(document: Document, selectors: string[]): HTMLElement[] {
  const seen = new Set<HTMLElement>();
  const found: HTMLElement[] = [];

  for (const selector of selectors) {
    for (const element of document.querySelectorAll<HTMLElement>(selector)) {
      if (seen.has(element)) {
        continue;
      }

      const text = textOf(element);
      if (text.length < 20) {
        continue;
      }

      seen.add(element);
      found.push(element);
    }
  }

  const selected: HTMLElement[] = [];

  found
    .sort((left, right) => {
      const byDepth = elementDepth(right) - elementDepth(left);
      if (byDepth !== 0) {
        return byDepth;
      }

      return textOf(left).length - textOf(right).length;
    })
    .forEach((candidate) => {
      if (selected.some((element) => candidate.contains(element))) {
        return;
      }

      selected.push(candidate);
    });

  return selected
    .sort((left, right) => {
      const position = left.compareDocumentPosition(right);
      if (position & Node.DOCUMENT_POSITION_FOLLOWING) {
        return -1;
      }

      if (position & Node.DOCUMENT_POSITION_PRECEDING) {
        return 1;
      }

      return 0;
    })
    .slice(0, 24);
}

function inferStatus(text: string): PurchaseStatus {
  return returnedSignals.some((signal) => text.includes(signal)) ? 'returned' : 'completed';
}

function countPageSignals(document: Document, url: URL, config: PageSignalConfig): number {
  const pageText = textOf(document.body);
  const pageLines = textLinesOf(document.body);
  let score = 0;

  if (config.urlHints.some((hint) => url.href.toLowerCase().includes(hint.toLowerCase()))) {
    score += 1;
  }

  const matchedSignalCount = config.textSignals.filter((signal) =>
    includesNormalizedText(pageText, [signal]),
  ).length;

  if (matchedSignalCount > 0) {
    score += Math.min(2, matchedSignalCount);
  }

  if (collectCandidateContainers(document, config.containerSelectors).length >= (config.minContainerCount ?? 1)) {
    score += 1;
  }

  if (extractOrderId(pageLines, defaultOrderIdLabels)) {
    score += 1;
  }

  return score;
}

function buildRawSnippet(lines: string[]): string {
  return lines.join(' | ').slice(0, 240);
}

function buildRecordFromContainer(
  container: ParentNode,
  fallbackRoot: ParentNode,
  config: HeuristicAdapterConfig,
  index: number,
  url: URL,
): ExtractedPurchaseRecord | null {
  const blockText = textOf(container);
  const blockLines = textLinesOf(container);
  const pageLines = textLinesOf(fallbackRoot);

  const productName = guessProductName(container, config.productSelectors, blockLines);
  if (!productName) {
    return null;
  }

  const orderId = extractOrderId(blockLines, config.orderIdLabels ?? defaultOrderIdLabels)
    ?? extractOrderId(pageLines, config.orderIdLabels ?? defaultOrderIdLabels);
  const purchaseDate = extractDate(blockLines, config.dateLabels ?? defaultDateLabels)
    ?? extractDate(pageLines, config.dateLabels ?? defaultDateLabels)
    ?? new Date().toISOString().slice(0, 10);
  const totalAmount = extractMoneyByLabels(blockLines, config.totalLabels ?? defaultTotalLabels)
    ?? extractMoneyByLabels(pageLines, config.totalLabels ?? defaultTotalLabels)
    ?? firstMoneyInLines(blockLines);
  const price = extractMoneyByLabels(blockLines, config.priceLabels ?? defaultPriceLabels)
    ?? firstMoneyInLines(blockLines)
    ?? totalAmount;
  const quantity = extractQuantityByLabels(blockLines, config.quantityLabels ?? defaultQuantityLabels)
    ?? parseQuantity(blockText)
    ?? Number((totalAmount && price && price > 0 ? totalAmount / price : 1).toFixed(0))
    ?? 1;

  if (totalAmount === undefined && price === undefined) {
    return null;
  }

  const productUrl =
    queryFirstAttribute(container, config.productLinkSelectors, 'href', url)
    ?? queryFirstAttribute(fallbackRoot, config.productLinkSelectors, 'href', url);
  const imageUrl =
    queryFirstAttribute(container, config.imageSelectors, 'src', url)
    ?? queryFirstAttribute(fallbackRoot, config.imageSelectors, 'src', url);
  const shopName = extractLabeledValue(
    blockLines,
    config.shopLabels ?? defaultShopLabels,
    '[^\\n]{2,80}',
  );
  const statusText = extractLabeledValue(blockLines, ['狀態', '訂單狀態', '商品狀態'], '[^\\n]{2,40}') ?? '';

  return {
    platform: config.platform,
    orderId,
    productName,
    productUrl,
    imageUrl,
    price: price ?? totalAmount ?? 0,
    quantity: quantity > 0 ? quantity : 1,
    totalAmount: totalAmount ?? (price ?? 0) * (quantity > 0 ? quantity : 1),
    purchaseDate,
    shopName,
    status: inferStatus(`${blockText} ${statusText}`),
    raw: {
      statusText,
      sourceSnippet: buildRawSnippet(blockLines),
      lineItemKey: orderId ? `${normalizeWhitespace(productName).toLowerCase()}-${index + 1}` : undefined,
    },
  };
}

function dedupeRecords(records: ExtractedPurchaseRecord[]): ExtractedPurchaseRecord[] {
  const seen = new Set<string>();
  const next: ExtractedPurchaseRecord[] = [];

  for (const record of records) {
    const key = [
      record.platform,
      record.orderId ?? '',
      normalizeWhitespace(record.productName).toLowerCase(),
      record.totalAmount,
      record.purchaseDate.slice(0, 10),
    ].join('|');

    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    next.push(record);
  }

  return next;
}

export function createHeuristicAdapter(config: HeuristicAdapterConfig): PlatformAdapter {
  return {
    platform: config.platform,
    match(url: string) {
      try {
        const parsedUrl = new URL(url);
        return config.hosts.some((host) => parsedUrl.hostname.includes(host));
      } catch {
        return false;
      }
    },

    isOrderSuccessPage(document: Document, url: URL) {
      return countPageSignals(document, url, config.success) >= (config.success.minSignals ?? 2);
    },

    isOrderHistoryPage(document: Document, url: URL) {
      return countPageSignals(document, url, config.history) >= (config.history.minSignals ?? 2);
    },

    extract(document: Document, pageKind: OrderPageKind, _url: URL) {
      const selectors =
        pageKind === 'history'
          ? [...config.history.containerSelectors, ...config.orderSelectors]
          : [...config.success.containerSelectors, ...config.orderSelectors];
      const containers = collectCandidateContainers(document, selectors);
      const scopedContainers = containers.length > 0 ? containers : [document.body];
      const records = scopedContainers
        .map((container, index) => buildRecordFromContainer(container, document.body, config, index, _url))
        .filter((record): record is ExtractedPurchaseRecord => record !== null);

      return dedupeRecords(records);
    },
  };
}
