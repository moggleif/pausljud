/**
 * Kör kontrollen av TDD-ordningen på en PR:s commits (#98).
 * Miljövariabler: BASE_SHA och HEAD_SHA (krävs), samt GITHUB_REPOSITORY,
 * GITHUB_TOKEN och PR_NUMBER för att läsa testissues och kommentera på PR:en.
 */
import { execFileSync } from 'node:child_process';
import { checkTddOrder, issueRefs, type Commit, type Violation } from './order.ts';

const MARKER = '<!-- tdd-order -->';
const API = 'https://api.github.com';
const FIELD = '\x1f';

const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' });

function readCommit(sha: string): Commit {
  const [subject = '', body = ''] = git('show', '-s', `--format=%s${FIELD}%b`, sha).split(FIELD);
  const files = git('diff-tree', '--no-commit-id', '--name-only', '-r', '-m', sha)
    .split('\n')
    .filter(Boolean);
  return { sha, subject, body: body.trim(), files };
}

function readCommits(base: string, head: string): Commit[] {
  const shas = git('rev-list', '--reverse', `${base}..${head}`).split('\n').filter(Boolean);
  return shas.map(readCommit);
}

interface GitHub {
  repo: string;
  token: string;
}

async function github<T>(gh: GitHub, path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API}/repos/${gh.repo}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${gh.token}`, Accept: 'application/vnd.github+json' },
  });
  if (!response.ok) throw new Error(`GitHub svarade ${response.status} på ${path}`);
  return (await response.json()) as T;
}

interface Issue {
  number: number;
  title: string;
  body: string | null;
}

/** Läser vilka kravissues varje testissue pekar på, till exempel "Skriv testerna för #10". */
async function readIssueLinks(gh: GitHub | null, commits: Commit[]) {
  const links = new Map<number, number[]>();
  if (!gh) return links;
  const testCommits = commits.filter((c) => c.subject.startsWith('Tester:'));
  const numbers = new Set(testCommits.flatMap((c) => issueRefs(`${c.subject}\n${c.body}`)));
  for (const number of numbers) {
    const issue = await github<Issue>(gh, `/issues/${number}`).catch(() => null);
    if (issue) links.set(number, issueRefs(`${issue.title}\n${issue.body ?? ''}`));
  }
  return links;
}

function report(violations: Violation[]): string {
  if (violations.length === 0) return `${MARKER}\nTDD-ordningen stämmer. ✅`;
  const rows = violations.map((v) => `- \`${v.sha.slice(0, 10)}\` ${v.subject}: ${v.reason}`);
  return [
    MARKER,
    '**TDD-ordningen stämmer inte** (se #38)',
    '',
    ...rows,
    '',
    'Committa testerna först med `Tester: … (röda)` och samma issue. Ren refaktorering märks',
    '`Refaktorering:`, och andra undantag motiveras med raden `TDD-undantag: <varför>`.',
    'En tillfällig commit tas bort med `git revert`, så räknas ingen av dem.',
  ].join('\n');
}

interface Comment {
  id: number;
  body: string;
}

/** Uppdaterar kontrollens kommentar. En ny kommentar skrivs bara när något är fel. */
async function comment(gh: GitHub, pr: string, violations: Violation[]) {
  const comments = await github<Comment[]>(gh, `/issues/${pr}/comments?per_page=100`);
  const existing = comments.find((c) => c.body.startsWith(MARKER));
  const body = JSON.stringify({ body: report(violations) });
  if (existing) await github(gh, `/issues/comments/${existing.id}`, { method: 'PATCH', body });
  else if (violations.length > 0)
    await github(gh, `/issues/${pr}/comments`, { method: 'POST', body });
}

async function main() {
  const { BASE_SHA, HEAD_SHA, GITHUB_REPOSITORY, GITHUB_TOKEN, PR_NUMBER } = process.env;
  if (!BASE_SHA || !HEAD_SHA) throw new Error('BASE_SHA och HEAD_SHA krävs');
  const gh =
    GITHUB_REPOSITORY && GITHUB_TOKEN ? { repo: GITHUB_REPOSITORY, token: GITHUB_TOKEN } : null;
  const commits = readCommits(BASE_SHA, HEAD_SHA);
  const violations = checkTddOrder(commits, await readIssueLinks(gh, commits));
  console.log(report(violations));
  if (gh && PR_NUMBER) await comment(gh, PR_NUMBER, violations);
  if (violations.length > 0) process.exitCode = 1;
}

await main();
