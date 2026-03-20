type YahooPageWindow = Window & {
  ISO_REDUX_DATA?: unknown;
};

function pageReadYahooIsoReduxData(): unknown | null {
  const value = (window as YahooPageWindow).ISO_REDUX_DATA;

  if (value === undefined) {
    return null;
  }

  try {
    return JSON.parse(JSON.stringify(value)) as unknown;
  } catch {
    return null;
  }
}

export async function fetchYahooIsoReduxDataInTab(
  tabId: number,
): Promise<{
  data: unknown | null;
}> {
  const [injectionResult] = await chrome.scripting.executeScript({
    target: {
      tabId,
    },
    world: 'MAIN',
    func: pageReadYahooIsoReduxData,
  });

  return {
    data: injectionResult?.result ?? null,
  };
}
