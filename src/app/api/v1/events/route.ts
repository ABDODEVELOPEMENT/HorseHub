import { contract } from "@/server/api/contract";
import { route } from "@/server/http/route";
import { openEventStream } from "@/server/realtime/stream";

export const GET = route(contract.streamEvents, ({ actor, request }) => openEventStream(actor, request.signal));
