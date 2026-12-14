export type PasswordCheckId =
  | "length"
  | "lower"
  | "upper"
  | "digit"
  | "symbol"
  | "long"
  | "unique"
  | "no-repeat"
  | "no-sequence"
  | "not-common";

export interface PasswordCheck {
  id: PasswordCheckId;
  passed: boolean;
}

export interface PasswordAnalysis {
  length: number;
  pool: number;
  entropyBits: number;
  score: 0 | 1 | 2 | 3 | 4;
  crackSeconds: number;
  checks: PasswordCheck[];
  isCommon: boolean;
}

const COMMON = new Set([
  "password",
  "password1",
  "123456",
  "12345678",
  "123456789",
  "12345",
  "qwerty",
  "qwerty123",
  "abc123",
  "111111",
  "iloveyou",
  "admin",
  "welcome",
  "letmein",
  "monkey",
  "dragon",
  "football",
  "master",
  "sunshine",
  "princess",
  "hello",
  "freedom",
  "whatever",
  "trustno1",
  "000000",
  "654321",
  "1q2w3e4r",
  "asdfgh",
  "zxcvbn",
  "passw0rd",
  "arabic",
  "محمد",
  "الله",
]);

/** Words and stems that leaked-password lists are built from. */
const COMMON_STEMS = [
  "password", "passw0rd", "p@ssword", "pa55word", "passwort", "contraseña",
  "qwerty", "qwertyuiop", "azerty", "asdf", "asdfgh", "zxcv", "zxcvbn",
  "letmein", "welcome", "admin", "administrator", "root", "toor", "guest",
  "iloveyou", "monkey", "dragon", "master", "sunshine", "princess", "football",
  "baseball", "basketball", "superman", "batman", "spiderman", "starwars",
  "trustno1", "login", "logout", "secret", "hello", "freedom", "whatever",
  "changeme", "default", "temp123", "test123", "user123", "abcd1234",
  "abcdef", "abc123", "111111", "000000", "123123", "121212", "654321",
  "1q2w3e4r", "1qaz2wsx", "zaq12wsx", "qazwsx", "qwe123", "asd123",
];

/** Common given names that show up in leaked passwords, usually with a year. */
const COMMON_NAMES = [
  "mohammed", "muhammad", "ahmed", "ahmad", "ali", "omar", "khalid", "saeed",
  "sara", "sarah", "noor", "lina", "huda", "amal", "layla", "maryam",
  "john", "james", "michael", "david", "daniel", "jessica", "ashley", "nicole",
  "jordan", "taylor", "charlie", "sophie", "hunter", "summer", "winter",
];

const SEQUENCES = [
  "abcdefghijklmnopqrstuvwxyz",
  "0123456789",
  "qwertyuiop",
  "asdfghjkl",
  "zxcvbnm",
];

/** True for the password families that every leaked-password list starts with. */
function looksCommon(password: string): boolean {
  const lower = password.toLowerCase();
  const compact = lower.replace(/[^a-z0-9]/gu, "");
  if (COMMON.has(lower) || COMMON.has(compact)) return true;
  if (compact.length < 4) return false;

  // All digits, or one digit repeated: 1234, 0000, 8675309.
  if (/^\d+$/u.test(compact)) return true;

  for (const stem of COMMON_STEMS) {
    if (compact === stem) return true;
    // stem + up to four trailing digits or symbols: password123, qwerty!, admin2024.
    if (compact.startsWith(stem) && compact.length - stem.length <= 4) return true;
    // digits or symbols before the stem: 123password, 2024admin.
    if (compact.endsWith(stem) && compact.length - stem.length <= 4) return true;
  }

  // A name with a year attached: mohammed2007, sara1999.
  const yearMatch = compact.match(/^([a-z]{3,12})(19|20)\d{2}$/u);
  if (yearMatch && COMMON_NAMES.some((name) => yearMatch[1].startsWith(name) || name.startsWith(yearMatch[1]))) {
    return true;
  }

  // Word + a single short numeric tail that is a date: jordan95, summer2010.
  const shortYear = compact.match(/^([a-z]{3,12})(\d{2,4})$/u);
  if (shortYear && COMMON_NAMES.includes(shortYear[1])) return true;

  return false;
}

function hasRun(value: string, run: number): boolean {
  const lower = value.toLowerCase();
  for (let index = 0; index + run <= lower.length; index += 1) {
    const slice = lower.slice(index, index + run);
    if (SEQUENCES.some((sequence) => sequence.includes(slice))) return true;
    const reversed = Array.from(slice).reverse().join("");
    if (SEQUENCES.some((sequence) => sequence.includes(reversed))) return true;
  }
  return false;
}

function hasRepeat(value: string): boolean {
  return /(.)\1{2,}/u.test(value) || /(.{2,4})\1{2,}/u.test(value);
}

export function analyzePassword(password: string): PasswordAnalysis {
  const length = Array.from(password).length;
  const lower = /[a-z]/u.test(password);
  const upper = /[A-Z]/u.test(password);
  const digit = /[0-9]/u.test(password);
  const symbol = /[^a-zA-Z0-9]/u.test(password);

  let pool = 0;
  if (lower) pool += 26;
  if (upper) pool += 26;
  if (digit) pool += 10;
  if (symbol) pool += 33;
  if (pool === 0 && length > 0) pool = 100; // non-latin letters only

  const unique = new Set(Array.from(password)).size;
  const uniqueRatio = length === 0 ? 0 : unique / length;
  const isCommon = looksCommon(password);
  const repeated = hasRepeat(password);
  const sequential = length >= 3 ? hasRun(password, 3) : false;

  let entropyBits = length > 0 ? length * Math.log2(Math.max(pool, 1)) : 0;
  if (uniqueRatio < 0.55) entropyBits *= 0.72;
  if (repeated) entropyBits *= 0.8;
  if (sequential) entropyBits *= 0.82;
  if (isCommon) entropyBits = Math.min(entropyBits, 10);
  if (length < 4) entropyBits = Math.min(entropyBits, 12);

  entropyBits = Math.max(0, Math.round(entropyBits * 10) / 10);

  let score: PasswordAnalysis["score"] = 0;
  if (entropyBits >= 80) score = 4;
  else if (entropyBits >= 60) score = 3;
  else if (entropyBits >= 40) score = 2;
  else if (entropyBits >= 26) score = 1;

  // 10 billion guesses per second: a modern offline attack on a fast hash.
  const crackSeconds = entropyBits === 0 ? 0 : Math.pow(2, entropyBits) / (2 * 1e10);

  const checks: PasswordCheck[] = [
    { id: "length", passed: length >= 8 },
    { id: "long", passed: length >= 14 },
    { id: "lower", passed: lower },
    { id: "upper", passed: upper },
    { id: "digit", passed: digit },
    { id: "symbol", passed: symbol },
    { id: "unique", passed: length > 0 && uniqueRatio >= 0.6 },
    { id: "no-repeat", passed: length > 0 && !repeated },
    { id: "no-sequence", passed: length > 0 && !sequential },
    { id: "not-common", passed: length > 0 && !isCommon },
  ];

  return { length, pool, entropyBits, score, crackSeconds, checks, isCommon };
}

/** Turns seconds into a short, honest phrase key. */
export function crackTimeKey(seconds: number): string {
  if (seconds < 1) return "instant";
  if (seconds < 60) return "seconds";
  if (seconds < 3600) return "minutes";
  if (seconds < 86_400) return "hours";
  if (seconds < 2_592_000) return "days";
  if (seconds < 31_536_000) return "months";
  if (seconds < 31_536_000 * 100) return "years";
  if (seconds < 31_536_000 * 1e6) return "centuries";
  return "ages";
}
