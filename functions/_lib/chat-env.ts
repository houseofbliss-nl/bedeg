// Types minimaux de l'environnement chat (Étape 2) pour le typecheck local.
// Au runtime, `env` est fourni par Cloudflare Pages (bindings durable objects).

export interface DurableObjectStub<T> {
  idFromName(name: string): unknown;
  get(id: unknown): T;
}

export interface ChatRoomEnv {
  CHAT_ROOM: DurableObjectStub<{ fetch(request: Request): Promise<Response> }>;
  CHAT_IMAGES: {
    put(key: string, value: ArrayBuffer | Blob, options?: { expirationTtl?: number }): Promise<void>;
    get(key: string): Promise<string | ArrayBuffer | null>;
  };
  CHAT_INDEX: {
    get(key: string): Promise<string | null>;
    put(key: string, value: string): Promise<void>;
    list(options?: { prefix?: string }): Promise<{ keys: Array<{ name: string }> }>;
    delete(key: string): Promise<void>;
  };
}