export async function translateText(text: string, from: string, to: string) {
  const url = new URL('https://translate.googleapis.com/translate_a/single');
  url.search = new URLSearchParams({
    client: 'gtx',
    sl: from,
    tl: to,
    dt: 't',
    q: text
  }).toString();

  const response = await fetch(url);
  if (!response.ok) throw new Error(`Translation failed with status ${response.status}`);

  const data: unknown = await response.json();
  if (!Array.isArray(data) || !Array.isArray(data[0])) {
    throw new Error('Translation service returned an invalid response');
  }

  const translatedText = data[0]
    .map(segment => Array.isArray(segment) && typeof segment[0] === 'string' ? segment[0] : '')
    .join('');
  if (!translatedText) throw new Error('Translation service returned no text');
  return translatedText;
}
