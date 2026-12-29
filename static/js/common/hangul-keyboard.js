const consonants = 'rRseEfaqQtTdwWczxvg'
const vowels = ['k', 'o', 'i', 'O', 'j', 'p', 'u', 'P', 'h', 'hk', 'ho', 'hl', 'y', 'n', 'nj', 'np', 'nl', 'b', 'm', 'ml', 'l']
const finals = ['', 'r', 'R', 'rt', 's', 'sw', 'sg', 'e', 'f', 'fr', 'fa', 'fq', 'ft', 'fx', 'fv', 'fg', 'a', 'q', 'qt', 't', 'T', 'd', 'w', 'c', 'z', 'x', 'v', 'g']

/** 두벌식 영타가 완성된 한글 음절로만 해석될 때 후보를 제공한다. */
export function hangulKeyboardSuggestion(value) {
  if (!/^[a-z]+(?:\s+[a-z]+)*$/i.test(value)) return ''
  const keys = value.replace(/[A-Z]/g, (key) => 'REQTWOP'.includes(key) ? key : key.toLowerCase())
  const words = []
  for (const word of keys.split(/\s+/)) {
    let result = ''
    let index = 0
    while (index < word.length) {
      const initial = consonants.indexOf(word[index++])
      if (initial < 0) return ''
      const pair = word.slice(index, index + 2)
      const vowel = vowels.includes(pair) ? pair : word[index]
      const medial = vowels.indexOf(vowel)
      if (medial < 0) return ''
      index += vowel.length
      const single = word.slice(index, index + 1)
      const double = word.slice(index, index + 2)
      let final = ''
      if (double.length === 2 && finals.includes(double) && !vowels.includes(word[index + 2])) final = double
      else if (single && finals.includes(single) && !vowels.includes(word[index + 1])) final = single
      index += final.length
      result += String.fromCharCode(0xac00 + (initial * 21 + medial) * 28 + finals.indexOf(final))
    }
    words.push(result)
  }
  return words.join(' ')
}
