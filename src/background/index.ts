import {
  createErrorResponse,
  isRuntimeMessage,
  type AppResponse,
  type RuntimeMessage,
} from '../shared/messaging/contracts';
import { handleRuntimeMessage } from './messages/router';

function toErrorResponse(error: unknown): AppResponse<never> {
  if (error instanceof Error) {
    return createErrorResponse('UNEXPECTED_ERROR', error.message);
  }

  return createErrorResponse('UNEXPECTED_ERROR', 'Unknown background error.');
}

chrome.runtime.onInstalled.addListener(() => {
  void chrome.sidePanel?.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => undefined);
});

chrome.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
  if (!isRuntimeMessage(message)) {
    sendResponse(createErrorResponse('INVALID_MESSAGE', 'Unsupported runtime message payload.'));
    return false;
  }

  void handleRuntimeMessage(message as RuntimeMessage, sender)
    .then((response) => {
      sendResponse(response);
    })
    .catch((error) => {
      sendResponse(toErrorResponse(error));
    });

  return true;
});
