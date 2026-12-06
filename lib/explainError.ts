// Turn raw javac / JVM messages into beginner-friendly explanations. Pure
// pattern-matching (no Java parser): each rule returns a plain-English summary of
// what went wrong plus one concrete fix hint, keeping the original text available.
// Vocabulary mirrors lib/curriculum.ts so the wording is consistent with lessons.

export interface ErrorExplanation {
  summary: string;
  hint: string;
  raw: string;
}

interface Rule {
  test: RegExp;
  summary: (m: RegExpMatchArray, raw: string) => string;
  hint: string;
}

function lineSuffix(raw: string): string {
  const m = raw.match(/Strategy\.java(?: line |:)(\d+)/);
  return m ? ` (around line ${m[1]})` : "";
}

const COMPILE_RULES: Rule[] = [
  {
    test: /';' expected/,
    summary: (_m, raw) => `You're missing a semicolon (;) at the end of a statement${lineSuffix(raw)}.`,
    hint: "Every statement ends with ; — add one at the end of the highlighted line.",
  },
  {
    test: /cannot find symbol/,
    summary: (_m, raw) => `Java doesn't recognise a name here${lineSuffix(raw)} — usually a typo, a variable you didn't declare, or a method that doesn't exist.`,
    hint: "Check spelling and that you declared the variable. Drone methods are like drone.moveEast(), drone.plant(Crop.WHEAT), drone.harvest().",
  },
  {
    test: /(?:'\)' expected|'\(' expected|unclosed)/,
    summary: (_m, raw) => `A parenthesis is missing or unmatched${lineSuffix(raw)}.`,
    hint: "Make sure every ( has a matching ) — count them on the line shown.",
  },
  {
    test: /(?:'\}' expected|reached end of file while parsing)/,
    summary: () => "A curly brace { } is missing — Java reached the end before everything was closed.",
    hint: "Check that every { has a matching }. The run() method and each loop/if need both braces.",
  },
  {
    test: /incompatible types(?:: (.+?) cannot be converted to (.+))?/,
    summary: (m, raw) =>
      m[1] && m[2]
        ? `You're putting a ${m[1].trim()} where a ${m[2].trim()} is expected${lineSuffix(raw)}.`
        : `You're storing a value in a variable of a different type${lineSuffix(raw)}.`,
    hint: "Types must match: an int can't hold a decimal (use double), and a String isn't a number.",
  },
  {
    test: /missing return statement/,
    summary: () => "A method that should hand back a value has a path that returns nothing.",
    hint: "Make sure every branch of the method ends with a return (e.g. return result;).",
  },
  {
    test: /variable (\w+) might not have been initialized/,
    summary: (m) => `You used the variable "${m[1]}" before giving it a value.`,
    hint: "Give it a starting value when you declare it, e.g. int total = 0;",
  },
  {
    test: /method .*cannot be applied to given types|cannot be applied to given types|no suitable method/,
    summary: (_m, raw) => `A method was called with the wrong number or type of inputs${lineSuffix(raw)}.`,
    hint: "Check the method's inputs — e.g. drone.plant needs a Crop: drone.plant(Crop.WHEAT).",
  },
  {
    test: /illegal start of (?:expression|type)/,
    summary: (_m, raw) => `Java hit something unexpected${lineSuffix(raw)} — often a missing ; or } on the line just above.`,
    hint: "Look at the line above the one shown for a missing ; or a stray brace/keyword.",
  },
  {
    test: /not a statement/,
    summary: (_m, raw) => `This isn't a complete statement${lineSuffix(raw)}.`,
    hint: "Often a missing = (assignment) or a typo — e.g. write x = x + 1; not x x + 1;.",
  },
  {
    test: /<identifier> expected/,
    summary: (_m, raw) => `Java expected a name (identifier) here${lineSuffix(raw)}.`,
    hint: "Check the declaration: a type and a name, like int count = 0;",
  },
  {
    test: /possible loss of precision/,
    summary: () => "You're putting a decimal value into a whole-number (int) variable.",
    hint: "Use double for decimals, or int division if you want to drop the fraction.",
  },
];

const RUNTIME_RULES: Rule[] = [
  {
    test: /Illegal move/,
    summary: () => "The drone tried to move off the edge of the field.",
    hint: "Guard moves with a bounds check — e.g. only move east while drone.x() < farm.width() - 1.",
  },
  {
    test: /already has/,
    summary: () => "You tried to plant on a tile that already has a crop.",
    hint: "Only plant on empty soil — harvest first, or skip tiles that aren't empty.",
  },
  {
    test: /(?:tick budget|kept running without spending ticks|step cap)/,
    summary: () => "Your program ran without finishing — a loop kept going without making progress.",
    hint: "Make sure the loop ends or the drone keeps acting. Every move/plant/harvest spends ticks; a while-loop needs its condition to eventually become false.",
  },
  {
    test: /NullPointerException/,
    summary: () => "Your code used something that was empty (null).",
    hint: "Check that the data you read actually exists on this objective — e.g. farm.prices() can be empty when the objective doesn't use it.",
  },
  {
    test: /ArrayIndexOutOfBounds(?:Exception)?(?::?\s*(?:Index )?(-?\d+))?/,
    summary: (m) => (m[1] ? `You read index ${m[1]}, which is outside the array.` : "You read a position outside the array."),
    hint: "Valid indexes go from 0 to length - 1. Loop with i < a.length, and the last item is a[a.length - 1].",
  },
  {
    test: /ArithmeticException:?\s*\/ by zero/,
    summary: () => "You divided by zero.",
    hint: "Make sure the number you divide (or % ) by is not 0.",
  },
  {
    test: /StringIndexOutOfBounds/,
    summary: () => "You read a character position that doesn't exist in the text.",
    hint: "charAt(i) needs 0 <= i < s.length().",
  },
];

function applyRules(raw: string, rules: Rule[], fallback: ErrorExplanation): ErrorExplanation {
  for (const rule of rules) {
    const m = raw.match(rule.test);
    if (m) return { summary: rule.summary(m, raw), hint: rule.hint, raw };
  }
  return fallback;
}

export function explainCompileError(raw: string): ErrorExplanation {
  return applyRules(raw, COMPILE_RULES, {
    summary: "The code didn't compile.",
    hint: "Read the highlighted line below — most errors are a missing ; or }, or a misspelled name.",
    raw,
  });
}

export function explainRuntimeError(raw: string): ErrorExplanation {
  return applyRules(raw, RUNTIME_RULES, {
    summary: "The program started but stopped with a runtime error.",
    hint: "Read the message below — it names what went wrong while your code was running.",
    raw,
  });
}
