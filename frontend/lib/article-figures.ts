/**
 * Splits a Markdown text after the paragraph that contains `marker`, so that a
 * figure can stand between the two parts. Without the marker nothing is split.
 */
export function splitAfterParagraph(body: string, marker: string): [string, string] | null {
  const at = body.indexOf(marker);
  if (at < 0) return null;
  const end = /\r?\n[ \t]*\r?\n/.exec(body.slice(at));
  if (!end) return [body, ''];
  const cut = at + end.index;
  return [body.slice(0, cut), body.slice(cut + end[0].length)];
}
