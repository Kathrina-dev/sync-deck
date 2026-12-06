
import { createClient } from "redis";
import { createAdapter } from "@socket.io/redis-adapter";
import { env } from "./env.js";

let pubClient;
let subClient;

export async function configureRedis(io) {
  if (!env.REDIS_URL) {
    console.log("Redis disabled: using local Socket.IO adapter");
    return;
  }

  pubClient = createClient({
    url: env.REDIS_URL
  });

  subClient = pubClient.duplicate();

  pubClient.on("error", (err) => {
    console.error("Redis publisher error:", err);
  });

  subClient.on("error", (err) => {
    console.error("Redis subscriber error:", err);
  });

  await Promise.all([
    pubClient.connect(),
    subClient.connect()
  ]);

  io.adapter(createAdapter(pubClient, subClient));

  console.log("Redis Socket.IO adapter connected");
}

export async function closeRedis() {
  await Promise.all(
    [pubClient, subClient]
      .filter(Boolean)
      .map(client => client.quit())
  );
}
