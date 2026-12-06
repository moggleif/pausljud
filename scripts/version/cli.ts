// Steg i publiceringen (#226): räknar fram versionen från VERSION, taggarna och
// PR-numret, och lämnar den till nästa jobb. Körs med Node direkt.
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { deployVersion, prNumberFrom } from './version.ts';

const git = (...args: string[]): string => execFileSync('git', args, { encoding: 'utf8' }).trim();

const subject = git('log', '-1', '--pretty=%s');
const runNumber = process.env.GITHUB_RUN_NUMBER ?? '0';
const prNumber = prNumberFrom(subject, runNumber);
const tags = git('tag', '--list').split('\n').filter(Boolean);
const version = deployVersion(readFileSync('VERSION', 'utf8'), tags, prNumber);

const outputs = [
  `version_string=${version.versionString}`,
  `tag_name=${version.tagName}`,
  `is_release=${version.isRelease}`,
];
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${outputs.join('\n')}\n`);
console.log(`Versionen blir ${version.tagName} (release: ${version.isRelease})`);
