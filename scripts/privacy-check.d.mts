export interface Term {
  number: number;
  pattern: RegExp;
}
export function loadTerms(text: string): Term[];
export function matchTerms(text: string, terms: Term[]): number[];
export function checkText(label: string, text: string, terms: Term[]): string[];
export function checkCommit(commit: { sha: string; authorDate: string; committerDate: string; message: string }, terms: Term[]): { dates: string[]; problems: string[] };
export function checkAddedLines(diff: string, terms: Term[], label?: string): string[];
