import type { AppResponse, RuntimeMessage } from './contracts';

export function sendRuntimeMessage<T>(message: RuntimeMessage): Promise<AppResponse<T>> {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(message, (response: AppResponse<T> | undefined) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }

      if (!response) {
        reject(new Error('No runtime response received.'));
        return;
      }

      resolve(response);
    });
  });
}

export async function expectSuccess<T>(message: RuntimeMessage): Promise<T> {
  const response = await sendRuntimeMessage<T>(message);

  if (!response.ok) {
    throw new Error(response.error.message);
  }

  return response.data;
}

