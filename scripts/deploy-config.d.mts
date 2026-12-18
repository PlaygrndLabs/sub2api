export function stripJsonc(text: string): string;
export function deployConfig(text: string, overrideName?: string, repo?: string | null): { name: string; containers?: { name?: string }[]; vars?: Record<string, string> } & Record<string, unknown>;
