import { rawHttpContract } from "@prisma/composer/http";
import node from "@prisma/composer/node";
import { secretString } from "@prisma/composer/zod";
import { compute } from "@prisma/composer-prisma-cloud";
import { z } from "zod";

export default compute({
  name: "web",
  deps: {},
  input: z.object({ databaseUrl: secretString(), runtimeSettings: secretString() }),
  build: node({ module: import.meta.url, dir: "./dist-production", entry: "server.mjs" }),
  expose: { http: rawHttpContract },
});
