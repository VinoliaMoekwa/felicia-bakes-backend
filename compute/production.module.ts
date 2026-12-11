import { appRoot } from "@prisma/composer";
import { publicUrl, variable } from "@prisma/composer-prisma-cloud";
import web from "./production.service.ts";

export default appRoot("felicia-bakes-web", ({ provision }) => {
  const databaseUrl = provision(variable.secret({ name: "FELICIA_DATABASE_URL" }));
  const runtimeSettings = provision(variable.secret({ name: "FELICIA_PRODUCTION_ENV" }));
  const server = provision(web, { input: { databaseUrl, runtimeSettings } });
  provision(publicUrl({ id: "productionSite", url: publicUrl.prismaBuild(), target: server.http }));
});
