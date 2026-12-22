// Normalize unambiguous English number phrases attached to contract units.
// This lets literal amounts take precedence over a model's extraction.
const units =
  'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(
    ' ',
  )
const tens = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ')
const values: Record<string, number> = Object.fromEntries([
  ...units.map((word, i) => [word, i]),
  ...tens.map((word, i) => [word, (i + 2) * 10]),
])
const scales: Record<string, number> = { thousand: 1e3, million: 1e6, billion: 1e9 }
const word = '(?:' + [...Object.keys(values), 'hundred', ...Object.keys(scales)].join('|') + ')'
const phrase = new RegExp(
  '(?<![0-9] )\\b(?:' +
    Object.keys(values).join('|') +
    ')' +
    '(?:[- ]+(?:and +)?' +
    word +
    ')*(?= +(barrels?|bbl|dollars?|usd|days?|weeks?|months?|years?)\\b)',
  'gi',
)
export function contractNumbers(input: string) {
  return input
    .replace(/-(?=(?:day|week|month|year)s?\b)/gi, ' ')
    .replace(/\ba (day|week|month|year)\b/gi, '1 $1')
    .replace(phrase, (match) => {
      let total = 0,
        n = 0
      for (const part of match.toLowerCase().split(/[- ]+/)) {
        if (part === 'and') continue
        if (part === 'hundred') n = (n || 1) * 100
        else if (scales[part]) {
          total += (n || 1) * scales[part]
          n = 0
        } else n += values[part]
      }
      return String(total + n)
    })
}
