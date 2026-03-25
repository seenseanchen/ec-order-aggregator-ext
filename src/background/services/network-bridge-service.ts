type PageNetworkCapturePayload = {
  url: string;
  method: string;
  response: unknown;
};

function pageNetworkBridgeMain(matchers: string[]): void {
  const bridgeSource = 'ec-order-aggregator';
  const bridgeType = 'network-response';
  const target = window as Window & {
    __ecOrderNetworkBridgeState?: {
      enabled: boolean;
      matchers: string[];
      fetchPatched?: boolean;
      xhrPatched?: boolean;
    };
  };

  const state = target.__ecOrderNetworkBridgeState ?? {
    enabled: false,
    matchers: [],
    fetchPatched: false,
    xhrPatched: false,
  };

  state.enabled = matchers.length > 0;
  state.matchers = Array.from(new Set(matchers));
  target.__ecOrderNetworkBridgeState = state;

  const shouldCapture = (url: string): boolean =>
    state.enabled && state.matchers.some((matcher) => url.includes(matcher));
  const emit = (payload: PageNetworkCapturePayload): void => {
    window.postMessage(
      {
        source: bridgeSource,
        type: bridgeType,
        payload,
      },
      '*',
    );
  };

  if (!state.fetchPatched) {
    const originalFetch = window.fetch.bind(window);

    window.fetch = async (...args) => {
      const response = await originalFetch(...args);
      const request = args[0];
      const responseUrl = response.url || (request instanceof Request ? request.url : String(request));
      const method =
        args[1]?.method ??
        (request instanceof Request ? request.method : 'GET');

      if (shouldCapture(responseUrl)) {
        const contentType = response.headers.get('content-type') ?? '';

        if (contentType.includes('json')) {
          response
            .clone()
            .json()
            .then((json) => {
              emit({
                url: responseUrl,
                method,
                response: json,
              });
            })
            .catch(() => undefined);
        }
      }

      return response;
    };

    state.fetchPatched = true;
  }

  if (!state.xhrPatched) {
    const originalOpen = XMLHttpRequest.prototype.open;
    const originalSend = XMLHttpRequest.prototype.send;

    XMLHttpRequest.prototype.open = function patchedOpen(method: string, url: string | URL, ...rest: unknown[]) {
      (
        this as XMLHttpRequest & {
          __ecOrderRequestMeta?: {
            method: string;
            url: string;
          };
        }
      ).__ecOrderRequestMeta = {
        method,
        url: String(url),
      };

      return (originalOpen as (...args: unknown[]) => unknown).call(this, method, url, ...rest);
    };

    XMLHttpRequest.prototype.send = function patchedSend(...args: unknown[]) {
      this.addEventListener(
        'load',
        () => {
          const requestMeta = (
            this as XMLHttpRequest & {
              __ecOrderRequestMeta?: {
                method: string;
                url: string;
              };
            }
          ).__ecOrderRequestMeta;
          const responseUrl = this.responseURL || requestMeta?.url || '';

          if (!shouldCapture(responseUrl)) {
            return;
          }

          const contentType = this.getResponseHeader('content-type') ?? '';
          if (!contentType.includes('json')) {
            return;
          }

          try {
            const json = JSON.parse(this.responseText);
            emit({
              url: responseUrl,
              method: requestMeta?.method ?? 'GET',
              response: json,
            });
          } catch {
            return;
          }
        },
        { once: true },
      );

      return originalSend.apply(this, args as []);
    };

    state.xhrPatched = true;
  }
}

export async function installNetworkBridgeInTab(
  tabId: number,
  matchers: string[],
): Promise<{
  installed: boolean;
}> {
  await chrome.scripting.executeScript({
    target: {
      tabId,
    },
    world: 'MAIN',
    func: pageNetworkBridgeMain,
    args: [matchers],
  });

  return {
    installed: matchers.length > 0,
  };
}
