// Körs före varje testfil. Riktiga nätverksanrop är förbjudna i tester (#39):
// allt som pratar med Spotify ska få en förfalskad fetch injicerad.
globalThis.fetch = (async (input: unknown) => {
  throw new Error(`Riktiga nätverksanrop är förbjudna i tester: ${String(input)}`);
}) as typeof fetch;
