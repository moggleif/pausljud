import { describe, expect, it } from 'vitest';
import { deployVersion, localVersion, prNumberFrom, releaseOf } from './version';

describe('#226 versionen i VERSION', () => {
  it('#226 två delar betyder minorns .0-release', () => {
    expect(releaseOf('0.4')).toBe('0.4.0');
  });

  it('#226 tre delar betyder den patchen', () => {
    expect(releaseOf('0.4.1')).toBe('0.4.1');
  });

  it('#226 blanksteg och radbrytning runt versionen räknas inte', () => {
    expect(releaseOf(' 0.4.1\n')).toBe('0.4.1');
  });
});

describe('#226 release eller kandidat', () => {
  it('#226 första publiceringen av en ny minor är releasen X.Y.0', () => {
    expect(deployVersion('0.5', ['v0.4.0', 'v0.4.0-CR230'], '232')).toEqual({
      versionString: '0.5.0',
      tagName: 'v0.5.0',
      isRelease: true,
    });
  });

  it('#226 en senare sammanslagning är en kandidat på releasen', () => {
    expect(deployVersion('0.4', ['v0.4.0', 'v0.4.0-CR230'], '232')).toEqual({
      versionString: '0.4.0 – CR232',
      tagName: 'v0.4.0-CR232',
      isRelease: false,
    });
  });

  it('#226 första publiceringen av en patch är den patchens release', () => {
    expect(deployVersion('0.4.1', ['v0.4.0'], '232')).toEqual({
      versionString: '0.4.1',
      tagName: 'v0.4.1',
      isRelease: true,
    });
  });

  it('#226 en kandidattagg betyder att versionen redan är släppt', () => {
    expect(deployVersion('0.4.1', ['v0.4.1-CR233'], '234').isRelease).toBe(false);
  });

  it('#226 en längre version med samma början räknas inte', () => {
    expect(deployVersion('0.4.1', ['v0.4.10', 'v0.4.10-CR300'], '301').isRelease).toBe(true);
  });
});

describe('#226 PR-numret', () => {
  it('#226 numret tas från sammanslagningens rubrik', () => {
    expect(prNumberFrom('Merge pull request #232 from moggleif/claude/x', '99')).toBe('232');
  });

  it('#226 utan nummer i rubriken används körningens nummer', () => {
    expect(prNumberFrom('Direkt till main', '99')).toBe('99');
  });
});

describe('#226 lokalt bygge', () => {
  it('#226 ett lokalt bygge visar versionen och tiden', () => {
    expect(localVersion('0.4', '2026-12-06 15:30')).toBe('0.4.0 – local 2026-12-06 15:30');
  });
});
