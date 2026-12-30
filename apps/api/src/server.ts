import { createServer } from 'node:http';
import { createApp } from './app.js';
import { config } from './config.js';
import { connectMongo } from './db/mongo.js';
import { attachWs } from './realtime/gateway.js';

await connectMongo(config.MONGO_URI);
const server = createServer(createApp());
attachWs(server);
server.listen(config.PORT, () => {
  console.log(`API listening on http://localhost:${config.PORT}`);
});
