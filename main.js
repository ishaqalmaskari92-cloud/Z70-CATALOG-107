import { DiscordSDK } from '@discord/embedded-app-sdk';

const cid = import.meta.env.VITE_DISCORD_CLIENT_ID;
const inDiscord = new URLSearchParams(location.search).has('frame_id');
const AV = { API: inDiscord ? '/.proxy/api' : '/api', user: null };
window.__AV = AV;

if (inDiscord) {
  try {
    const sdk = new DiscordSDK(cid);
    await sdk.ready();
    const { code } = await sdk.commands.authorize({
      client_id: cid, response_type: 'code', state: '', prompt: 'none', scope: ['identify']
    });
    const r = await fetch(AV.API + '/token', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code })
    });
    const { access_token } = await r.json();
    const auth = await sdk.commands.authenticate({ access_token });
    AV.user = auth.user;
  } catch (e) {
    console.error('Discord auth failed', e);
  }
}
await import('./app.js');
