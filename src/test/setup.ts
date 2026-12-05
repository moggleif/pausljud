// Körs före varje testfil. Riktiga nätverksanrop är förbjudna i tester (#39):
// allt som pratar med Spotify ska få en förfalskad fetch injicerad.
globalThis.fetch = (input: string | URL | Request) =>
  Promise.reject(
    new Error(
      `Riktiga nätverksanrop är förbjudna i tester: ${input instanceof Request ? input.url : input.toString()}`,
    ),
  );
