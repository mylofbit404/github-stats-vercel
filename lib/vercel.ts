// Minimal Vercel request and response types, kept local so the project has no SDK package to audit.
export interface VercelRequest {
  method?: string;
  query: Record<string, string | string[] | undefined>;
  headers: Record<string, string | string[] | undefined>;
}

export interface VercelResponse {
  setHeader(name: string, value: number | string | readonly string[]): void;
  status(code: number): VercelResponse;
  send(body: unknown): VercelResponse;
  end(body?: string): VercelResponse;
}
