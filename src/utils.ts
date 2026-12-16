export const parseNameColor = (raw: string) => {
  const match = raw.match(/^\[(#[0-9a-fA-F]{6})\](.*)$/);
  if (match) return { color: match[1], name: match[2] };
  return { color: '', name: raw };
};

export const buildNameColor = (name: string, color: string) => {
  return color ? `[${color}]${name}` : name;
};