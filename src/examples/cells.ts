import type { Cell, PromptCell, Version } from '../engine/types.ts';

const HAIKU = 'anthropic/claude-haiku-5.5';

const text = (id: string, source: string): Cell => ({ id, kind: 'text', source });
const python = (id: string, source: string): Cell => ({ id, kind: 'python', source });
type Wording = { source: string; fields?: string; model?: string };
const prompt = (id: string, name: string, wordings: Wording[], more: Partial<PromptCell> = {}): Cell => {
  const versions = wordings.map(({ source, fields = '', model = HAIKU }, i): Version => ({ id: 'abc'[i], source, fields, model, think: false }));
  return { id, kind: 'prompt', name, each: null, versions, chosen: versions.at(-1)!.id, check: '', ...more };
};

export const WRITTEN: Record<string, { title: string; cells: Cell[] }> = {
  'bike-shop': {
    title: 'Bike shop texts',
    cells: [
      text(
        'about',
        `Eight texts came in overnight. This works out who should answer each one, checks how well that went, and writes back to the ones that can’t wait.

The light cells are prompts and the dark ones are Python. Every cell makes something with a name, and the cells below can use it. Change any of them and only what depended on it has to run again.

One of the eight still goes to the wrong person. See if you can fix it.`,
      ),
      python(
        'texts',
        `texts = [
    {"said": "my chain skips on hills, can I bring it in", "who": "front desk"},
    {"said": "do you guys price match", "who": "front desk"},
    {"said": "got a flat on the way to work, how long", "who": "front desk"},
    {"said": "while it's on the stand can you do brakes", "who": "mechanic"},
    {"said": "is my bike done yet?? I need it saturday", "who": "mechanic"},
    {"said": "CONGRATS you're approved for $50,000", "who": "nobody"},
    {"said": "what are your hours on new years day", "who": "front desk"},
    {"said": "you still have my gravel bike, right", "who": "mechanic"},
]`,
      ),
      prompt(
        'routes',
        'routes',
        [
          { source: 'This text came in to our bike shop. Who should answer it?\n\n{{text.said}}', fields: 'who: front desk | mechanic | nobody\nurgent: yes/no' },
          {
            source:
              'This text came in to our bike shop. Who should answer it?\n\nThe mechanic answers about bikes we already have in the shop. The front desk does everything else, and fixes flats while people wait. Nobody answers spam.\n\n{{text.said}}',
            fields: 'who: front desk | mechanic | nobody\nurgent: yes/no',
          },
        ],
        { each: { item: 'text', list: 'texts' }, check: 'answer.who == text.who' },
      ),
      python(
        'waiting',
        `waiting = [
    {"said": text["said"], "who": route["who"]}
    for text, route in zip(texts, routes)
    if route["urgent"]
]
waiting`,
      ),
      prompt(
        'replies',
        'replies',
        [
          {
            source:
              'You’re the {{message.who}} at a small bike shop. Text this person back in one or two short, friendly sentences, with no emoji.\n\nWe’re open 10 to 6, fixing a flat takes about 20 minutes while they wait, and anybody whose bike is in the shop gets an update by noon.\n\n{{message.said}}',
          },
        ],
        { each: { item: 'message', list: 'waiting' } },
      ),
    ],
  },

  triage: {
    title: 'Triage',
    cells: [
      python(
        'texts',
        `texts = [
    "my chain skips on hills, can I bring it in",
    "do you guys price match",
    "got a flat on the way to work, how long",
]`,
      ),
      prompt('routes', 'routes', [{ source: 'This text came in to our bike shop. Who should answer it?\n{{text}}', fields: 'who: front desk | mechanic\nurgent: yes/no' }], { each: { item: 'text', list: 'texts' } }),
      python('rush', 'rush = [text for text, route in zip(texts, routes) if route["urgent"]]'),
      prompt('reply', 'reply', [{ source: 'Text back from a small bike shop, in one friendly sentence. Flats take 20 minutes.\n{{rush}}' }]),
    ],
  },

  towns: {
    title: 'Towns',
    cells: [
      python('towns', `towns = [
    "Provo",
    "Moab",
    "Logan",
]`),
      prompt('todo', 'to_do', [{ source: 'What’s one thing worth doing in {{town}}, Utah? Ten words or less, no period.' }], { each: { item: 'town', list: 'towns' } }),
    ],
  },

  telephone: {
    title: 'Telephone',
    cells: [
      text('about', 'What’s left of a saying after it’s been through three languages and back? Each prompt here goes through the list the one before it made.'),
      python(
        'sayings',
        `sayings = [
    "I'm all ears, so spill the beans.",
    "He kicked the bucket before he could bury the hatchet.",
    "It costs an arm and a leg, but it's the bee's knees.",
    "Don't count your chickens before they hatch.",
    "She let the cat out of the bag and then hit the road.",
]`,
      ),
      prompt('finnish', 'finnish', [{ source: 'Translate this into Finnish, word for word. Answer with just the translation.\n\n{{saying}}' }], { each: { item: 'saying', list: 'sayings' } }),
      prompt('japanese', 'japanese', [{ source: 'Translate this into Japanese, as literally as you can. Answer with just the translation.\n\n{{line}}' }], { each: { item: 'line', list: 'finnish' } }),
      prompt('swahili', 'swahili', [{ source: 'Translate this into Swahili, as literally as you can. Answer with just the translation.\n\n{{line}}' }], { each: { item: 'line', list: 'japanese' } }),
      prompt('english', 'english', [{ source: 'Translate this into English, as literally as you can. Answer with just the translation.\n\n{{line}}' }], { each: { item: 'line', list: 'swahili' } }),
      python(
        'left',
        `from difflib import SequenceMatcher

def alike(a, b):
    a, b = a.lower().split(), b.lower().split()
    return round(SequenceMatcher(None, a, b).ratio(), 2)

[
    {"went in": a, "came back": b, "same words": alike(a, b)}
    for a, b in zip(sayings, english)
]`,
      ),
    ],
  },

  counting: {
    title: 'Can it count to 1?',
    cells: [
      text(
        'about',
        `If a number’s even, halve it. If it’s odd, triple it and add one. Every number anyone has tried gets to 1 eventually, and the question is whether a small model can say how long that takes.

There are two versions of the prompt. A just asks, and B has it write out every number on the way. Switch between them and the chart redraws itself.`,
      ),
      python(
        'steps',
        `def steps(n):
    count = 0
    while n != 1:
        n = n // 2 if n % 2 == 0 else 3 * n + 1
        count += 1
    return count

numbers = [5, 6, 7, 9, 11, 12, 14, 15, 18, 19, 22, 25, 28, 33, 36, 39]`,
      ),
      prompt(
        'guesses',
        'guesses',
        [
          { source: 'Start with {{n}}. If it’s even, halve it, and if it’s odd, triple it and add one. How many steps does it take to get to 1?', fields: 'steps: whole number' },
          {
            source: 'Start with {{n}}. If it’s even, halve it, and if it’s odd, triple it and add one. Write down every step until you get to 1, numbered, and then say how many there were.',
            fields: 'path: list of whole numbers\nsteps: whole number',
          },
        ],
        { each: { item: 'n', list: 'numbers' }, check: 'answer.steps == steps(n)', chosen: 'a' },
      ),
      python(
        'chart',
        `import matplotlib.pyplot as plt

real = [steps(n) for n in numbers]
said = [guess["steps"] for guess in guesses]

plt.plot(range(len(numbers)), real, "o-", label="really")
plt.plot(range(len(numbers)), said, "x", ms=10, mew=3, label="it said")
plt.xticks(range(len(numbers)), numbers)
plt.ylabel("steps to 1")
plt.legend()`,
      ),
    ],
  },
};
