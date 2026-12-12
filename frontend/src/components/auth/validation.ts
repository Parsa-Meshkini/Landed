export function isEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
}

export const MIN_PASSWORD_LENGTH = 8

/*
 * Password strength (#62), mirrored from backend/app/core/password_policy.py: keep the two in step.
 * The most common passwords and the patterns behind them, checked after undoing simple
 * substitutions (p@ssw0rd) and trailing digits/symbols (password123!). Long passphrases pass.
 */
const COMMON_PASSWORDS = new Set([
  'password', 'passwort', 'motdepasse', 'contrasena', 'contraseña', 'parol', 'haslo', 'qwerty', 'qwertyui',
  'qwertyuiop', 'azerty', 'azertyuiop', 'asdfgh', 'asdfghjk', 'asdfghjkl', 'zxcvbn', 'zxcvbnm', 'qazwsx',
  'qazwsxedc', 'zaqwsx', 'zaqxsw', 'abc', 'abcd', 'abcdef', 'abcdefg', 'abcdefgh', 'iloveyou', 'welcome',
  'letmein', 'monkey', 'dragon', 'football', 'baseball', 'soccer', 'hockey', 'basketball', 'sunshine',
  'princess', 'admin', 'administrator', 'root', 'user', 'login', 'master', 'shadow', 'superman', 'batman',
  'trustno', 'secret', 'hello', 'freedom', 'whatever', 'starwars', 'computer', 'internet', 'samsung', 'google',
  'iphone', 'charlie', 'michael', 'jennifer', 'jessica', 'ashley', 'daniel', 'thomas', 'jordan', 'hunter',
  'ranger', 'buster', 'summer', 'winter', 'spring', 'autumn', 'love', 'lovely', 'family', 'money', 'default',
  'changeme', 'test', 'tester', 'guest', 'student', 'students', 'school', 'college', 'university', 'canada',
  'toronto', 'ontario', 'maple', 'landed', 'newcomer', 'bonjour', 'soleil', 'chocolat', 'loulou', 'doudou',
  'amour', 'hola', 'amor', 'teamo', 'tequiero', 'pakistan', 'india', 'iran', 'china', 'mexico', 'nigeria',
  'brazil', 'pokemon', 'naruto', 'minecraft', 'fortnite', 'killer', 'access', 'flower', 'cookie', 'cheese',
  'banana', 'orange', 'purple', 'silver', 'golden', 'diamond', 'angel', 'baby', 'mustang', 'ferrari',
  'corvette', 'matrix', 'ninja', 'qwer', 'asdf', 'zxcv', 'aaaa',
])

const LEET: Record<string, string> = { '@': 'a', '4': 'a', '0': 'o', '1': 'i', '!': 'i', '3': 'e', $: 's', '5': 's', '7': 't', '+': 't' }
const SEQUENCES = ['abcdefghijklmnopqrstuvwxyz', '01234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm', 'azertyuiop', 'qsdfghjklm', '1234567890', '0987654321']

const leet = (s: string) => [...s].map((c) => LEET[c] ?? c).join('')
/** Drop leading/trailing digits and symbols: "Password123!" -> "password". */
const core = (s: string) => s.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '')

/** 12345678, 87654321, abcdefgh, qwertyui, ... (any run along one sequence, wrapping). */
function isRun(value: string): boolean {
  if (value.length < 4) return false
  return SEQUENCES.some((seq) => {
    const back = [...seq].reverse().join('')
    return (seq + seq).includes(value) || (back + back).includes(value)
  })
}

export function isWeakPassword(password: string, who: { email?: string; name?: string } = {}): boolean {
  const folded = password.toLowerCase().trim()
  if (new Set(folded).size <= 2) return true
  const compact = folded.replace(/[\s\-_.]/g, '')
  if (isRun(compact)) return true
  const personal = new Set(
    [(who.email ?? '').toLowerCase().split('@')[0], ...(who.name ?? '').toLowerCase().split(/\s+/), 'landed'].map((p) =>
      p.replace(/[^\p{L}]/gu, ''),
    ),
  )
  for (const candidate of new Set([compact, leet(compact)])) {
    for (const value of [candidate, core(candidate), leet(core(compact))]) {
      if (COMMON_PASSWORDS.has(value) || isRun(value)) return true
      if (value.length >= 3 && personal.has(value)) return true
    }
  }
  return false
}
