function requiredText(env, name) {
  const value = env[name]?.trim();
  if (!value) throw new Error(`Falta ${name} en .env.`);
  return value;
}

export function readConfig(env) {
  const whatsappNumber = requiredText(env, 'WHATSAPP_NUMBER');
  if (!/^\d{8,15}$/.test(whatsappNumber)) throw new Error('WHATSAPP_NUMBER debe contener solo dígitos.');
  const port = Number(requiredText(env, 'PORT'));
  if (!Number.isSafeInteger(port) || port < 1 || port > 65535) throw new Error('PORT debe estar entre 1 y 65535.');
  const backendApiUrl = requiredText(env, 'BACKEND_API_URL').replace(/\/$/, '');
  if (!/^https?:\/\//.test(backendApiUrl)) throw new Error('BACKEND_API_URL debe ser una URL HTTP.');
  if (env.NODE_ENV === 'production' && !backendApiUrl.startsWith('https://')) throw new Error('BACKEND_API_URL debe usar HTTPS.');
  return Object.freeze({
    port, whatsappNumber, backendApiUrl,
    enableMap: env.ENABLE_MAP?.trim() === 'true',
    enableMessage: env.ENABLE_MESSAGE?.trim() === 'true',
    turnstileSiteKey: requiredText(env, 'TURNSTILE_SITE_KEY'),
  });
}
