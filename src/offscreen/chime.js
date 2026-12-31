import { playWakeChime } from '../shared/chime.js';

playWakeChime();

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === 'PLAY_WAKE_CHIME') {
    playWakeChime().then((ok) => sendResponse({ ok }));
    return true;
  }
});
