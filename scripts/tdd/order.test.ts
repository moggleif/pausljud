import { describe, expect, it } from 'vitest';
import { checkTddOrder, issueRefs, type Commit } from './order.ts';

const commit = (subject: string, files: string[], body = ''): Commit => ({
  sha: subject.slice(0, 7).padEnd(7, '0'),
  subject,
  body,
  files,
});

const NO_LINKS = new Map<number, number[]>();

describe('#98 issuehänvisningar i commitmeddelanden', () => {
  it('#98 hittar alla issuenummer i Refs och Closes', () => {
    expect(issueRefs('Refs #8, #10\nCloses #11')).toEqual([8, 10, 11]);
  });

  it('#98 räknar varje nummer en gång', () => {
    expect(issueRefs('Refs #8 och #8')).toEqual([8]);
  });
});

describe('#98 kontroll av TDD-ordningen', () => {
  it('#98 testcommit följd av implementation för samma issue godkänns', () => {
    const commits = [
      commit('Tester: tider (röda)', ['src/util/time.test.ts'], 'Refs #59'),
      commit('Tolka tider', ['src/util/time.ts'], 'Refs #59'),
    ];
    expect(checkTddOrder(commits, NO_LINKS)).toEqual([]);
  });

  it('#98 implementation utan föregående testcommit stoppas', () => {
    const commits = [commit('Tolka tider', ['src/util/time.ts'], 'Refs #59')];
    const violations = checkTddOrder(commits, NO_LINKS);
    expect(violations.map((v) => v.subject)).toEqual(['Tolka tider']);
    expect(violations[0]?.reason).toContain('#59');
  });

  it('#98 testcommit efter implementationen räcker inte', () => {
    const commits = [
      commit('Tolka tider', ['src/util/time.ts'], 'Refs #59'),
      commit('Tester: tider (röda)', ['src/util/time.test.ts'], 'Refs #59'),
    ];
    expect(checkTddOrder(commits, NO_LINKS)).toHaveLength(1);
  });

  it('#98 testcommit för en annan issue räcker inte', () => {
    const commits = [
      commit('Tester: tider (röda)', ['src/util/time.test.ts'], 'Refs #60'),
      commit('Tolka tider', ['src/util/time.ts'], 'Refs #59'),
    ];
    expect(checkTddOrder(commits, NO_LINKS)).toHaveLength(1);
  });

  it('#98 testissue som pekar på kravissuen godkänns', () => {
    const commits = [
      commit('Tester: uppspelning (röda)', ['src/spotify/sdk.test.ts'], 'Refs #46'),
      commit('Uppspelning i webbläsaren', ['src/spotify/sdk.ts'], 'Refs #10'),
    ];
    const links = new Map([[46, [10, 39]]]);
    expect(checkTddOrder(commits, links)).toEqual([]);
  });

  it('#98 implementation utan issuehänvisning stoppas', () => {
    const commits = [
      commit('Tester: tider (röda)', ['src/util/time.test.ts'], 'Refs #59'),
      commit('Tolka tider', ['src/util/time.ts']),
    ];
    const violations = checkTddOrder(commits, NO_LINKS);
    expect(violations).toHaveLength(1);
    expect(violations[0]?.reason).toContain('issue');
  });

  it('#98 testcommit som också ändrar produktionskod stoppas', () => {
    const commits = [
      commit('Tester: tider (röda)', ['src/util/time.test.ts', 'src/util/time.ts'], 'Refs #59'),
    ];
    const violations = checkTddOrder(commits, NO_LINKS);
    expect(violations).toHaveLength(1);
    expect(violations[0]?.reason).toContain('produktionskod');
  });

  it('#98 commits som inte rör produktionskod kontrolleras inte', () => {
    const commits = [
      commit('Uppdatera README', ['README.md']),
      commit('Tester: fler fall', ['src/util/time.test.ts', 'src/test/fakeFetch.ts'], 'Refs #59'),
      commit('CI: nytt steg', ['.github/workflows/pages.yml'], 'Refs #98'),
    ];
    expect(checkTddOrder(commits, NO_LINKS)).toEqual([]);
  });

  it('#98 refaktorering godkänns utan nya tester', () => {
    const commits = [commit('Refaktorering: dela upp App', ['src/ui/App.tsx'], 'Refs #99')];
    expect(checkTddOrder(commits, NO_LINKS)).toEqual([]);
  });

  it('#98 motiverat undantag godkänns, men inte ett tomt', () => {
    const ok = commit(
      'Ta bort demo',
      ['src/main.tsx'],
      'TDD-undantag: tar bort en tillfällig överträdelse',
    );
    const empty = commit('Ta bort demo', ['src/main.tsx'], 'TDD-undantag:');
    expect(checkTddOrder([ok], NO_LINKS)).toEqual([]);
    expect(checkTddOrder([empty], NO_LINKS)).toHaveLength(1);
  });

  it('#98 en commit som återställs senare i samma PR kontrolleras inte', () => {
    const bad = commit('Tillfällig ändring', ['src/util/time.ts'], 'Refs #59');
    const revert = commit(
      'Ta bort den tillfälliga ändringen',
      ['src/util/time.ts'],
      `This reverts commit ${bad.sha}.\n\nRefs #59`,
    );
    expect(checkTddOrder([bad, revert], NO_LINKS)).toEqual([]);
  });

  it('#98 en återställning av en commit utanför PR:en kontrolleras som vanligt', () => {
    const revert = commit(
      'Ta bort något gammalt',
      ['src/util/time.ts'],
      'This reverts commit 0123456789abcdef.\n\nRefs #59',
    );
    expect(checkTddOrder([revert], NO_LINKS)).toHaveLength(1);
  });

  it('#98 sammanslagningar från main kontrolleras inte', () => {
    const commits = [commit("Merge branch 'main' into feature", ['src/util/time.ts'])];
    expect(checkTddOrder(commits, NO_LINKS)).toEqual([]);
  });
});
