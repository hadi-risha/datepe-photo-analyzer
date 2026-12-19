import { createApp } from './app.js';
import { config } from './config.js';
import { createProvider } from './services/vision/index.js';

const provider = createProvider();
createApp(provider).listen(config.PORT, () => {
  console.log(`API on http://localhost:${config.PORT}  (vision: ${provider.name}${provider.model !== 'none' ? ` / ${provider.model}` : ''})`);
});
