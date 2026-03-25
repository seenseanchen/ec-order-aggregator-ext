import type { PurchasePlatform } from '../models/purchase';

const platformHostSuffixes: Record<PurchasePlatform, string[]> = {
  pchome: ['pchome.com.tw', 'ecimg.tw'],
  momo: ['momo.com.tw', 'momoshop.com.tw'],
  shopee: ['shopee.tw'],
  yahoo: ['buy.yahoo.com', 'tw.buy.yahoo.com', 'yahoo.com', 'yahoo.com.tw', 'yec.tw'],
};

function isAllowedHostname(hostname: string, allowedSuffixes: string[]): boolean {
  return allowedSuffixes.some((suffix) => hostname === suffix || hostname.endsWith(`.${suffix}`));
}

export function sanitizePlatformUrl(
  platform: PurchasePlatform,
  candidate: string | undefined,
): string | undefined {
  if (!candidate) {
    return undefined;
  }

  try {
    const parsed = new URL(candidate);
    const protocol = parsed.protocol.toLowerCase();

    if (protocol !== 'https:' && protocol !== 'http:') {
      return undefined;
    }

    if (!isAllowedHostname(parsed.hostname.toLowerCase(), platformHostSuffixes[platform])) {
      return undefined;
    }

    return parsed.toString();
  } catch {
    return undefined;
  }
}
