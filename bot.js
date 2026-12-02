import { Client, GatewayIntentBits, Events } from 'discord.js';

export function startBot() {
  if (!process.env.DISCORD_TOKEN) {
    console.warn('DISCORD_TOKEN غير مضبوط: تم تشغيل الخادم بدون البوت.');
    return;
  }
  const client = new Client({ intents: [GatewayIntentBits.Guilds] });

  client.once(Events.ClientReady, (c) => console.log(`البوت جاهز: ${c.user.tag}`));

  client.on(Events.InteractionCreate, async (i) => {
    try {
      if (i.isChatInputCommand() && i.commandName === 'catalog') {
        await i.launchActivity();
      }
    } catch (e) {
      console.error(e);
      if (!i.replied && !i.deferred) {
        await i.reply({ content: 'تعذر فتح الكتالوج. تأكد أن Activities مفعّلة للتطبيق.', ephemeral: true }).catch(() => {});
      }
    }
  });

  client.login(process.env.DISCORD_TOKEN);
}
