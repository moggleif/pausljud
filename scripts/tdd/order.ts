/** Kontroll av arbetssättet i #38: tester committas före implementationen (#98). */

export interface Commit {
  sha: string;
  subject: string;
  body: string;
  files: readonly string[];
}

/** Testissue → de kravissues som den beskriver tester för. */
export type IssueLinks = ReadonlyMap<number, readonly number[]>;

export interface Violation {
  sha: string;
  subject: string;
  reason: string;
}

const TEST_PREFIX = 'Tester:';
const REFACTOR_PREFIX = 'Refaktorering:';
const MERGE_PREFIX = 'Merge ';
const EXCEPTION = /^TDD-undantag:\s*\S/m;
const ISSUE_REF = /#(\d+)/g;
const TEST_FILE = /(^src\/test\/|\.test\.tsx?$)/;
const REVERT = /This reverts commit ([^\s.]+)\./;

export function issueRefs(text: string): number[] {
  const numbers = [...text.matchAll(ISSUE_REF)].map((match) => Number(match[1]));
  return [...new Set(numbers)];
}

const isProductionFile = (path: string) => path.startsWith('src/') && !TEST_FILE.test(path);

const touchesProduction = (commit: Commit) => commit.files.some(isProductionFile);

const isTestCommit = (commit: Commit) => commit.subject.startsWith(TEST_PREFIX);

/** Sammanslagningar, refaktoreringar och motiverade undantag behöver inga nya tester. */
const isExempt = (commit: Commit) =>
  commit.subject.startsWith(MERGE_PREFIX) ||
  commit.subject.startsWith(REFACTOR_PREFIX) ||
  EXCEPTION.test(commit.body);

/** Issues som en testcommit täcker: de den nämner och de kravissues som testissuerna pekar på. */
function coveredIssues(commit: Commit, links: IssueLinks): number[] {
  const refs = issueRefs(`${commit.subject}\n${commit.body}`);
  return refs.flatMap((ref) => [ref, ...(links.get(ref) ?? [])]);
}

function implementationViolation(commit: Commit, tested: ReadonlySet<number>): string | null {
  const refs = issueRefs(`${commit.subject}\n${commit.body}`);
  if (refs.length === 0) return 'Ändrar produktionskod men hänvisar inte till någon issue.';
  if (refs.some((ref) => tested.has(ref))) return null;
  const list = refs.map((ref) => `#${ref}`).join(', ');
  return `Ändrar produktionskod för ${list} utan en tidigare Tester:-commit för samma issue.`;
}

function violationFor(commit: Commit, tested: ReadonlySet<number>): string | null {
  if (isTestCommit(commit)) {
    return touchesProduction(commit) ? 'Tester:-commiten ändrar också produktionskod.' : null;
  }
  if (!touchesProduction(commit) || isExempt(commit)) return null;
  return implementationViolation(commit, tested);
}

const sameCommit = (sha: string, ref: string) => sha.startsWith(ref) || ref.startsWith(sha);

/** En commit som återställs i samma PR tar ut sig själv, till exempel en tillfällig överträdelse. */
function withoutReverted(commits: readonly Commit[]): Commit[] {
  const pairs = commits.flatMap((revert) => {
    const ref = REVERT.exec(revert.body)?.[1];
    const original = ref ? commits.find((c) => sameCommit(c.sha, ref)) : undefined;
    return original ? [original, revert] : [];
  });
  return commits.filter((commit) => !pairs.includes(commit));
}

/** Går igenom en PR:s commits i ordning, äldst först. */
export function checkTddOrder(commits: readonly Commit[], links: IssueLinks): Violation[] {
  const tested = new Set<number>();
  const violations: Violation[] = [];
  for (const commit of withoutReverted(commits)) {
    const reason = violationFor(commit, tested);
    if (reason) violations.push({ sha: commit.sha, subject: commit.subject, reason });
    if (isTestCommit(commit) && !reason) {
      for (const issue of coveredIssues(commit, links)) tested.add(issue);
    }
  }
  return violations;
}
