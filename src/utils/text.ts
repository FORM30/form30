/** Håller ihop tal och enhet, så att "10 000 steg" aldrig bryts mitt i. */
export const together = (text: string): string =>
  text.replace(/(\d) (?=\d{3}(?!\d)|(?:p|min|minuter|sekunder|steg|dagar|kg|cm|%)(?![\wåäö]))/g, '$1\u00a0');
