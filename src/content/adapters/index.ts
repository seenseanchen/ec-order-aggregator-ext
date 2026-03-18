import { momoAdapter } from './momo';
import { pchomeAdapter } from './pchome';
import { shopeeAdapter } from './shopee';
import type { PlatformAdapter } from './types';
import { yahooAdapter } from './yahoo';

const adapters: PlatformAdapter[] = [pchomeAdapter, momoAdapter, shopeeAdapter, yahooAdapter];

export function getAdapterForUrl(url: string): PlatformAdapter | undefined {
  return adapters.find((adapter) => adapter.match(url));
}

