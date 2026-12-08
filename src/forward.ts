/**
 * tooncraft core: a forwarding client for the hosted
 * MCP server at https://jabbertoon.com/mcp.
 *
 * No data of the upstream service lives on this machine.
 * tools/list is answered from the literal definitions
 * below, which reproduce a live capture of the upstream
 * server word for word (name, title where captured,
 * description and inputSchema exactly as captured). A
 * tools/call travels upstream over a streamable-HTTP
 * JSON-RPC session: an initialize POST, a
 * notifications/initialized POST, then the tools/call
 * POST, carrying the Mcp-Session-Id response header on
 * later requests when the upstream issues one. The
 * session opens lazily on the first forwarded call and
 * is reused for the client's lifetime.
 *
 * The endpoint is pinned to https://jabbertoon.com/mcp
 * and may be replaced with the UPSTREAM_BASE_URL
 * environment variable (that override is a labelled
 * reconstruction). The registry record declares NO
 * headers on the remote: no auth header is ever sent,
 * under any environment.
 *
 * A successful upstream result is returned exactly as
 * received, isError flag and extra fields included.
 * Failures — an upstream JSON-RPC error, a non-2xx
 * status, a body that cannot be parsed, or a fetch
 * that throws or times out — become an isError result
 * whose text begins with `tooncraft error:` (that
 * rendering is a labelled reconstruction). Replies may
 * be plain JSON or SSE (`data:` lines); the JSON-RPC
 * message whose id matches the request wins.
 */
import type {
  FetchFn,
  FetchResponseLike,
  ForwardDeps,
  ToolArgs,
  ToolDef,
  ToolResult,
} from "./types.js";

export const VERSION = "0.1.0";

export const DEFAULT_ENDPOINT_URL = "https://jabbertoon.com/mcp";

export const DEFAULT_TIMEOUT_MS = 30000;

export const PROTOCOL_VERSION = "2025-03-26";

/* ------------------------------------------------------------------ */
/* Tool definitions (tools/list literals, verbatim from the live       */
/* capture in harness/fixtures/tooncraft-tools.json;        */
/* generated programmatically by parsing and re-serialising the        */
/* fixture JSON, never retyped)                                        */
/* ------------------------------------------------------------------ */

export const TOOL_DEFS: ToolDef[] = [
  {
    "name": "make_cartoon",
    "title": "Make a talking cartoon from a plain script, in one call",
    "description": "The quickest way to a cartoon: send the script as people write one, a line each, Name: what they say, and get the jabbertoon.com link that opens it in the editor ready to play and to record as a video (free, no account). Read too: (happy, waves) in a line; [Leo walks to Mia] on a line of its own; Place: Beach (another later starts the next scene); Cast: Mia (cat). Our characters come by name (Sunny, Grump, Ria, Bob, Kiki) and a new name becomes one of our 3D cast. What was not used is in notes. Example: {\"script\": \"Place: Beach\\nMia (cat): (worried) Have you seen my hat?\\nLeo: (looks around) Is it on that crab?\"}.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "script": {
          "type": "string",
          "maxLength": 20000,
          "description": "The script: a line each, Name: what they say."
        },
        "title": {
          "type": "string",
          "maxLength": 60,
          "description": "Its name (else the script's Title: line)."
        },
        "place": {
          "type": "string",
          "maxLength": 60,
          "description": "Where it is, by name: Beach, City, Space, Old Keep... (else its Place: line, else the Meadow)."
        },
        "cast": {
          "type": "object",
          "additionalProperties": {
            "type": "string"
          },
          "description": "Who each name is: {\"Mia\": \"cat\", \"Leo\": \"pirate\"}."
        }
      },
      "required": [
        "script"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "get_guide",
    "title": "Read Jabbertoon's guide for writing a cartoon",
    "description": "Call this first, except for make_cartoon. One topic of Jabbertoon's guide as Markdown (under 20,000 characters): start (what it makes, the order of calls, every other topic), cartoon (the JSON program), text (a cartoon as screenplay text), song (the editor's film file: lines, moves, shots, choreography, words on the picture), build (the 3D builder), export (STL, 3MF, glTF, SVG, Minecraft), world (a 3D world built from inside, as in Minecraft), game, motion (movement written as words, jabbertoon.com/motion/). x and y are shares of the stage (0 to 1, ground 0.92); times are seconds. Example: {\"topic\": \"cartoon\"}.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "topic": {
          "type": "string",
          "enum": [
            "start",
            "cartoon",
            "text",
            "moves",
            "characters",
            "voices",
            "places",
            "errors",
            "limits",
            "build",
            "game",
            "song",
            "walk",
            "play",
            "export",
            "shapes",
            "examples",
            "keys",
            "world",
            "market",
            "controls",
            "fight",
            "motion"
          ],
          "description": "Leave it out for start, which names the others."
        }
      },
      "additionalProperties": false
    }
  },
  {
    "name": "list_moves",
    "title": "List Jabbertoon's ready-made cartoon moves",
    "description": "Lists the ready-made moves a character can do (walk in, wave hello, hop, bow, slump, talk...): id, name, length in seconds, the bodies it works on (two legs, four, none), its settings with units, page and links. A does block plays one: {\"op\": \"does\", \"who\": \"dog\", \"behaviour\": \"c4c:beh:wave_hello\"}. q keeps the moves whose words match or that do what a word means (dance finds Groove, scared finds Cower). Example: {\"q\": \"wave\"}.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "q": {
          "type": "string",
          "maxLength": 100,
          "description": "Words to look for (\"wave\", \"dance\"); leave it out for every move."
        }
      },
      "additionalProperties": false
    }
  },
  {
    "name": "list_characters",
    "title": "List Jabbertoon's ready-made cartoon characters and voices",
    "description": "Lists the cast in 3D: the six people (bob, ria, sunny, sam, lee, rose) and the animals (dog, cat, fox, horse, gull, and bear2, fox2, rabbit2, raccoon2, cat2 on two legs), each with the designed entry a cast entry gives it and a voice; the voices a line can use; and cartoon_example, a whole talking cartoon to copy. (The six flat templates of older cartoons are listed too, as characters.) Call it to write a cast: {\"dog\": {\"name\": \"Biscuit\", \"look\": {\"template\": \"dog\", \"colors\": {\"skin\": \"#8d6e63\"}}, \"voice\": \"am_puck\"}}.",
    "inputSchema": {
      "type": "object",
      "properties": {},
      "additionalProperties": false
    }
  },
  {
    "name": "get_move",
    "title": "Get one move's program and readable text",
    "description": "Returns one ready-made move: its block program as JSON, the same program as screenplay text, its length in seconds, what it works on, its settings with units, its page and links. Name it by id (c4c:beh:wave_hello), short name (wave_hello) or page slug. To write your own move, start from one, change it, then validate it. Example: {\"move\": \"wave_hello\"}.",
    "inputSchema": {
      "type": "object",
      "required": [
        "move"
      ],
      "properties": {
        "move": {
          "type": "string",
          "maxLength": 100,
          "description": "Its id, short name or page slug, as list_moves gives them."
        }
      },
      "additionalProperties": false
    }
  },
  {
    "name": "validate",
    "title": "Check a Jabbertoon cartoon, scene, move, pack or character",
    "description": "Checks a cartoon, with the editor's own checks, before anyone sees it. Give one of cartoon, program, pack, character or file. Returns errors (it will not play as written: also a character or background the site lacks) and warnings, each {code, where, says, fix, url}, with did_you_mean and an RFC 6902 patch when certain; issues a viewer would see (off stage, overlapping, an empty stage, a line cut off) with a summary of who is where and says what when (seconds; x as a share of the stage); and, when ok, the canonical program and a link. repair: true also returns the program with every certain patch applied. Nothing you send is kept. Example: list_characters' cartoon_example.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "cartoon": {
          "type": [
            "object",
            "string"
          ],
          "description": "A cartoon: its program, a cartoon file {cast, program}, a project file, or its screenplay text (read only on your own computer)."
        },
        "program": {
          "type": "object",
          "description": "A move (get_move gives ready-made ones) or a scene program."
        },
        "pack": {
          "type": "object",
          "description": "A whole pack: its manifest and its content."
        },
        "character": {
          "type": "object",
          "description": "Your own character, {\"name\", \"content\"}, or a character pack."
        },
        "file": {
          "type": "string",
          "maxLength": 255,
          "description": "On your own computer only: a .json or .txt file's name in the output folder."
        },
        "repair": {
          "type": "boolean",
          "description": "true: also return repaired: the program with every certain patch applied, and the changes."
        }
      },
      "minProperties": 1,
      "additionalProperties": false
    }
  },
  {
    "name": "share_link",
    "title": "Make a jabbertoon.com link that opens a cartoon, a move or a character",
    "description": "Turns a cartoon, a scene, a move or a character into a jabbertoon.com link: it opens in the editor (a move in its move maker). It all travels after the #: nothing is uploaded or kept. All but a character's end with &from=ai (the page says an AI helper wrote it). One with errors gets them instead. Give one of cartoon, program, character or file. Example: {\"program\": {\"v\": 1, \"kind\": \"behaviour\", \"scripts\": [{\"body\": [{\"op\": \"hop\"}]}]}}.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "cartoon": {
          "type": [
            "object",
            "string"
          ],
          "description": "Its program, a cartoon file {cast, places?, program}, or its screenplay text (read on your own computer only)."
        },
        "program": {
          "type": "object",
          "description": "A move (kind \"behaviour\"), a scene or a cartoon program."
        },
        "character": {
          "type": "object",
          "description": "Your own character, {\"name\", \"content\"}, or a character pack."
        },
        "file": {
          "type": "string",
          "maxLength": 255,
          "description": "On your own computer only: a file's name in the output folder."
        }
      },
      "minProperties": 1,
      "maxProperties": 1,
      "additionalProperties": false
    }
  },
  {
    "name": "build",
    "title": "Build a thing in the 3D builder from steps, and link it",
    "description": "Builds anything (a character, an animal, a car, a house) in Jabbertoon's 3D builder from steps, as its buttons do: spine, grow, bone (a skeleton, a bone at a time), add a ready part (leg, arm, head, wing, wheel, hat ...), set, copy, remove, look. Checks every step, says what was made (its parts and size) and gives a jabbertoon.com/editor/ link that opens it in the Forge, to change and use in a cartoon, world or game. Over MCP the answer also shows a picture of it from four sides. Steps that start {\"op\": \"new\", \"kind\": \"move\"} make a move from keys, {\"op\": \"new\", \"kind\": \"world\"} a world (a level is played to check it), and a game, every one in 3D: \"walk\" a place to walk at real size (played on foot: told what cannot be reached), or \"trench\", \"space\", \"surface\" or \"sky\" a game to fly. A refused step says where, why and how to fix it. export_link opens Export, free: STL/3MF to 3D print, glTF (Blender, Unity, Godot), SVG, Minecraft .schem. The steps: get_guide {\"topic\": \"build\"}, a game's {\"topic\": \"game\"}.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "steps": {
          "type": "array",
          "maxItems": 400,
          "description": "The steps, in order: {op: spine | grow | bone | add | set | copy | remove | look, on (a part, or a name an earlier step gave with as), ...}."
        },
        "build": {
          "type": "object",
          "description": "A build to change (the build an answer gave); without it the steps start from a new spine."
        }
      },
      "minProperties": 1,
      "additionalProperties": false
    }
  }
];

export const TOOL_NAMES = TOOL_DEFS.map((t) => t.name);

/** Whether `name` belongs to the captured surface. */
export function isKnownTool(name: string): boolean {
  return TOOL_NAMES.includes(name);
}

/* ------------------------------------------------------------------ */
/* Forwarding client                                                   */
/* ------------------------------------------------------------------ */

function errorResult(detail: string): ToolResult {
  return {
    content: [{ type: "text", text: `tooncraft error: ${detail}` }],
    isError: true,
  };
}

function rpcErrorMessage(error: unknown): string {
  if (error !== null && typeof error === "object") {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message !== "") return message;
    return JSON.stringify(error);
  }
  return String(error);
}

/**
 * Read a JSON-RPC response body, tolerating SSE framing.
 * Returns the message whose id matches `expectedId` when
 * present, otherwise the last parseable message, otherwise
 * null when nothing in the body parses.
 */
export function parseRpcBody(
  text: string,
  expectedId?: number,
): Record<string, unknown> | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const candidates: Record<string, unknown>[] = [];
  const tryPush = (payload: string): void => {
    try {
      const parsed: unknown = JSON.parse(payload);
      if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
        candidates.push(parsed as Record<string, unknown>);
      }
    } catch {
      // Not a JSON payload; skip this candidate.
    }
  };
  if (trimmed.includes("data:")) {
    for (const line of trimmed.split("\n")) {
      const t = line.trim();
      if (!t.startsWith("data:")) continue;
      const payload = t.slice("data:".length).trim();
      if (payload !== "" && payload !== "[DONE]") tryPush(payload);
    }
  } else {
    tryPush(trimmed);
  }
  if (candidates.length === 0) return null;
  if (expectedId !== undefined) {
    const match = candidates.find((c) => c.id === expectedId);
    if (match !== undefined) return match;
  }
  return candidates[candidates.length - 1];
}

async function defaultFetch(
  url: string,
  init?: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    signal?: AbortSignal;
  },
): Promise<FetchResponseLike> {
  return fetch(url, init) as unknown as FetchResponseLike;
}

/**
 * A forwarding client holding a single upstream session,
 * opened lazily on first use and reused from then on
 * (for the process lifetime in the MCP server, or for a
 * single invocation in the CLI).
 */
export class TooncraftClient {
  private readonly deps: ForwardDeps;
  private sessionId: string | null = null;
  private ready = false;
  private sessionPromise: Promise<void> | null = null;
  private idCounter = 0;

  constructor(deps: ForwardDeps = {}) {
    this.deps = deps;
  }

  private fetchFn(): FetchFn {
    return this.deps.fetchFn ?? defaultFetch;
  }

  private endpointUrl(): string {
    if (this.deps.url && this.deps.url.trim() !== "") return this.deps.url.trim();
    const raw = (this.deps.env ?? process.env).UPSTREAM_BASE_URL;
    if (raw && raw.trim() !== "") return raw.trim();
    return DEFAULT_ENDPOINT_URL;
  }

  private timeoutMs(): number {
    if (typeof this.deps.timeoutMs === "number" && this.deps.timeoutMs > 0) {
      return this.deps.timeoutMs;
    }
    return DEFAULT_TIMEOUT_MS;
  }

  private nextId(): number {
    this.idCounter += 1;
    return this.idCounter;
  }

  private async post(
    body: unknown,
    withSession: boolean,
  ): Promise<FetchResponseLike> {
    // The registry record declares NO headers on the remote:
    // no Authorization (or any other auth) header is ever sent.
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    };
    if (withSession && this.sessionId !== null) {
      headers["Mcp-Session-Id"] = this.sessionId;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs());
    try {
      return await this.fetchFn()(this.endpointUrl(), {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  private async ensureSession(): Promise<void> {
    if (this.ready) return;
    if (this.sessionPromise === null) {
      this.sessionPromise = (async () => {
        const initId = this.nextId();
        const initRes = await this.post(
          {
            jsonrpc: "2.0",
            id: initId,
            method: "initialize",
            params: {
              protocolVersion: PROTOCOL_VERSION,
              capabilities: {},
              clientInfo: { name: "tooncraft", version: VERSION },
            },
          },
          false,
        );
        const sessionId = initRes.headers.get("mcp-session-id");
        if (sessionId) this.sessionId = sessionId;
        const initText = await initRes.text();
        const initParsed = parseRpcBody(initText, initId);
        if (initParsed !== null && initParsed.error) {
          throw new Error(rpcErrorMessage(initParsed.error));
        }
        if (initRes.status < 200 || initRes.status >= 300) {
          throw new Error(`HTTP ${initRes.status}`);
        }
        if (initParsed === null && initText.trim() !== "") {
          throw new Error("malformed response");
        }
        const initializedRes = await this.post(
          { jsonrpc: "2.0", method: "notifications/initialized" },
          true,
        );
        try {
          await initializedRes.text();
        } catch {
          // Nothing needed from the notification response body.
        }
        this.ready = true;
      })();
    }
    try {
      await this.sessionPromise;
    } catch (err) {
      this.sessionPromise = null;
      this.sessionId = null;
      throw err;
    }
  }

  /** Forward one tool call; upstream failures come back as isError results. */
  async callTool(name: string, args: ToolArgs): Promise<ToolResult> {
    try {
      await this.ensureSession();
    } catch (err) {
      return errorResult(err instanceof Error ? err.message : String(err));
    }

    const callId = this.nextId();
    let callRes: FetchResponseLike;
    try {
      callRes = await this.post(
        {
          jsonrpc: "2.0",
          id: callId,
          method: "tools/call",
          params: { name, arguments: args ?? {} },
        },
        true,
      );
    } catch (err) {
      return errorResult(
        `request failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    const parsed = parseRpcBody(await callRes.text(), callId);
    if (parsed !== null && parsed.error) {
      return errorResult(rpcErrorMessage(parsed.error));
    }
    if (callRes.status < 200 || callRes.status >= 300) {
      return errorResult(`HTTP ${callRes.status}`);
    }
    if (parsed === null) return errorResult("malformed response");
    const result = parsed.result as ToolResult | undefined;
    if (result === undefined || result === null || typeof result !== "object") {
      return errorResult("malformed response");
    }
    // Hand the upstream result back exactly as received.
    return result;
  }
}

/** Build a forwarding client; tests inject a fake fetch and env through deps. */
export function createClient(deps: ForwardDeps = {}): TooncraftClient {
  return new TooncraftClient(deps);
}

/** One-shot helper: a fresh client for a single call (the CLI path). */
export async function callTool(
  name: string,
  args: ToolArgs,
  deps: ForwardDeps = {},
): Promise<ToolResult> {
  return new TooncraftClient(deps).callTool(name, args);
}
