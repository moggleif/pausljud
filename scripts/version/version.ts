// Versionerna för Pausljuds byggen (#226), samma modell som Libell. Filen VERSION
// innehåller major.minor, eller major.minor.patch för en patch. Första
// publiceringen av en version är releasen. Varje senare sammanslagning är en
// kandidat som visas som "X.Y.Z – CR<PR>" och taggas "vX.Y.Z-CR<PR>" (en tagg får
// inte ha blanksteg). Taggarna avgör: har versionen någon tagg är den släppt.
// Används av publiceringen (cli.ts) och av det lokala bygget (vite.config.ts).

export interface DeployVersion {
  /** Visas under namnet, till exempel "0.4.0" eller "0.4.0 – CR232". */
  versionString: string;
  /** Taggen som publiceringen skapar, till exempel "v0.4.0" eller "v0.4.0-CR232". */
  tagName: string;
  /** Sant för själva releasen, som också blir en GitHub Release. */
  isRelease: boolean;
}

/** "0.4" → "0.4.0", "0.4.1" → "0.4.1". */
export function releaseOf(versionFile: string): string {
  const version = versionFile.trim();
  return version.split('.').length === 2 ? `${version}.0` : version;
}

export function deployVersion(
  versionFile: string,
  tags: readonly string[],
  prNumber: string,
): DeployVersion {
  const release = releaseOf(versionFile);
  const releaseTag = `v${release}`;
  const released = tags.some((tag) => tag === releaseTag || tag.startsWith(`${releaseTag}-`));
  if (!released) return { versionString: release, tagName: releaseTag, isRelease: true };
  return {
    versionString: `${release} – CR${prNumber}`,
    tagName: `${releaseTag}-CR${prNumber}`,
    isRelease: false,
  };
}

/** En sammanslagning har "#<PR>" i rubriken. Annars håller körningens nummer taggen unik. */
export function prNumberFrom(subject: string, fallback: string): string {
  return /#(\d+)/.exec(subject)?.[1] ?? fallback;
}

/** Ett lokalt bygge är ingen kandidat och får aldrig ett CR-nummer. */
export function localVersion(versionFile: string, stamp: string): string {
  return `${releaseOf(versionFile)} – local ${stamp}`;
}
