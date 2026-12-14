export const titleCaseName = (name) =>
  (name || '').trim().replace(/[^\s'-]+/g, (word) => {
    const lowerWord = word.toLowerCase();
    if (word !== lowerWord && word !== word.toUpperCase()) return word;
    return lowerWord.charAt(0).toUpperCase() + lowerWord.slice(1);
  });
