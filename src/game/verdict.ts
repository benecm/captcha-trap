// The displayed characters are uppercase, but keyboards deliver whatever
// case/padding they like — judge the characters, not the casing.
export const textAnswerMatches = (input: string, text: string): boolean =>
  input.trim().toUpperCase() === text