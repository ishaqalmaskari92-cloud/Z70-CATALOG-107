import 'dotenv/config';
import { REST, Routes } from 'discord.js';

const rest = new REST().setToken(process.env.DISCORD_TOKEN);

// POST ينشئ الأمر أو يحدّثه بدون حذف أمر الدخول الأساسي للـ Activity
await rest.post(Routes.applicationCommands(process.env.DISCORD_CLIENT_ID), {
  body: {
    name: 'catalog',
    description: 'افتح كتالوج الأنمي والأفلام والمانجا',
    type: 1,
    integration_types: [0],
    contexts: [0]
  }
});
console.log('تم تسجيل الأمر /catalog');
