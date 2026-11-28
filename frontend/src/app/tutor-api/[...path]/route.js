import { createWebGateway } from "../../../../telegram-bot/web-gateway.mjs";

export const runtime = "nodejs";

let gateway;

async function handle(request) {
  try {
    gateway ??= createWebGateway(process.env);
    return await gateway(request);
  } catch {
    return Response.json({ error: "Учебный сервер не настроен." }, { status: 503 });
  }
}

export { handle as GET, handle as POST };
