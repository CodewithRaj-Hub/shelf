// Vercel entry point. The same request handler that `node server.mjs` uses is
// exported here, so the local app and the deployment cannot drift apart.
import { handler } from "../server.mjs";

export default handler;
