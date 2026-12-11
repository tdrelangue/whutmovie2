import "server-only";

// The easter-egg riddles. Server only: the accepted answers never reach the
// browser. Text approved by Thomas on 2026-12-11. French titles are accepted too.
// Since then the riddles live in the database (edited at /admin/riddles, see
// qpub-riddle-store.js); these stay as the fallback when it can't be read.

export const POOLS = {
  beer: [
    {
      id: "up",
      text: "A recently widowed senior finds a child on his porch. Instead of calling the boy's parents, he takes him to another continent. Nobody comes looking. In the end, the kid annoys him so much he brings him back home.",
      answers: ["up", "là-haut"],
    },
    {
      id: "nemo",
      text: "A widower with severe anxiety lets his only son out of his sight once, on the first day of school. It goes exactly as badly as he said it would. He spends the next week with a woman who forgets who he is every few minutes, while his son is held in a glass cell by a dentist.",
      answers: ["finding nemo", "le monde de nemo", "nemo"],
    },
    {
      id: "oz",
      text: "A girl kills a woman the moment she arrives in a new country, then teams up with three strangers to kill the woman's sister.",
      answers: ["the wizard of oz", "le magicien d'oz"],
    },
    {
      id: "diehard",
      text: "A New York cop crashes his estranged wife's Christmas Eve party uninvited, refuses to leave the building and throws a fit. By morning he has destroyed several floors and killed people. Her colleagues have a rough night.",
      answers: ["die hard", "piège de cristal"],
    },
    {
      id: "truman",
      text: "A man's wife, best friend and mother have lied to him every day of his life. For money. Millions of people knew, and nobody told him.",
      answers: ["the truman show"],
    },
  ],
  popcorn: [
    {
      id: "starwars",
      text: "A farm boy is recruited by an old hermit into a religion he'd never heard of the day before. Days later he uses it to blow up a government facility with hundreds of thousands of people inside. They give him a medal.",
      answers: ["star wars", "a new hope", "star wars a new hope", "star wars episode iv", "star wars episode 4", "la guerre des étoiles", "un nouvel espoir"],
    },
    {
      id: "frozen",
      text: "A woman with severe anxiety moves to a mountain to avoid her sister, who got engaged that morning to a man she'd just met.",
      answers: ["frozen", "la reine des neiges"],
    },
    {
      id: "groundhog",
      text: "A weatherman can't leave a small town until a woman finally likes him. It takes him years.",
      answers: ["groundhog day", "un jour sans fin"],
    },
    {
      id: "toystory",
      text: "In a shared room, the residents live in terror of the day they'll be replaced. A new resident arrives convinced he can fly and that the others report to him, so the longest-serving resident, a local cowboy, tries to have him removed. It escalates, and both end up held by the neighbour's kid, who runs experiments.",
      answers: ["toy story"],
    },
    {
      id: "bttf",
      text: "A high-school kid's best friend is a sixty-something scientist who scammed a group of terrorists. When they come to collect, the kid flees in the scientist's car and ends up having to set his own parents up on a date. That's hard, because his mother is into him.",
      answers: ["back to the future", "retour vers le futur"],
    },
  ],
  final: [
    { id: "avatar", text: "Basically Pocahontas in space.", answers: ["avatar"] },
    { id: "lionking", text: "Hamlet, with fur.", answers: ["the lion king", "le roi lion"] },
    {
      id: "lotr",
      text: "A short guy inherits his uncle's jewelry and spends a year walking it across a continent to destroy it. Nine people set out with him, and most quit or die along the way. A creepy stranger follows them the whole way, insisting it was his birthday present.",
      answers: ["the lord of the rings", "the fellowship of the ring", "lotr", "le seigneur des anneaux", "la communauté de l'anneau"],
    },
    {
      id: "inception",
      text: "A man is hired to plant an idea in an heir's head. To do it he has to fall asleep inside a sleep inside a sleep, his dead wife keeps crashing the job, and nobody is sure he ever woke up.",
      answers: ["inception"],
    },
    {
      id: "fightclub",
      text: "An insomniac with a furniture problem starts an evening sports club with a soap salesman.",
      answers: ["fight club"],
    },
  ],
};

export const WRONG_LINES = [
  "Nope. Have you tried watching a movie?",
  "Wrong. Your popcorn is getting cold.",
  "Bold guess. Wrong, but bold.",
  "That's not it. Have a sip and think about what you've done.",
  "Incorrect. Your beer is judging you.",
  "No. And no, there are no hints. Stop looking.",
  "Wrong. Somewhere, a film student is laughing at you.",
  "That's a movie. Just not this one.",
  "Nope. Go ask your friend with the three-hour bread movie.",
  "Did you fall asleep during this one?",
  "Wrong. Have another beer, it can only help. (It can't.)",
  "I'd recommend a movie, but clearly you don't watch them.",
  "Swing and a miss. The popcorn's gone, by the way.",
];

const LEADING_ARTICLE = /^(the|a|an|le|la|les|l|un|une)\s+/;

// "Le Magicien d'Oz!" → "magicien d oz": no case, accents, punctuation or leading article.
export function normalizeTitle(text) {
  return String(text ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(LEADING_ARTICLE, "");
}

function editDistance(a, b) {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current.push(Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost));
    }
    previous = current;
  }
  return previous[b.length];
}

// Short titles must be exact; longer ones forgive one or two typos.
function allowedTypos(length) {
  if (length <= 4) return 0;
  return length <= 8 ? 1 : 2;
}

export function isRightAnswer(riddle, guess) {
  const clean = normalizeTitle(guess);
  if (!clean) return false;
  return riddle.answers.some((answer) => {
    const target = normalizeTitle(answer);
    return editDistance(clean, target) <= allowedTypos(target.length);
  });
}

export const RIDDLE_DOORS = ["beer", "popcorn", "final"];

// riddles: the door's riddles (from the database); the built-in ones if left out.
export function findRiddle(pool, id, riddles) {
  // Own keys only: a door named like an object built-in ("constructor") finds nothing.
  if (!Object.hasOwn(POOLS, pool)) return null;
  return (riddles ?? POOLS[pool]).find((riddle) => riddle.id === id) ?? null;
}

export function pickRiddle(pool, riddles) {
  riddles = riddles?.length ? riddles : POOLS[pool];
  const riddle = riddles[Math.floor(Math.random() * riddles.length)];
  return { id: riddle.id, text: riddle.text };
}

export function pickWrongLine(previous) {
  const choices = WRONG_LINES.filter((line) => line !== previous);
  return choices[Math.floor(Math.random() * choices.length)];
}

export const RIDDLE_TEXT_MAX = 1000;
export const ANSWER_MAX = 120;
export const ANSWERS_MAX = 20;

// A riddle typed in the admin: answers come one per line. Returns
// { riddle } with clean values, or { error } in words.
export function checkRiddleInput({ door, text, answers }) {
  if (!RIDDLE_DOORS.includes(door)) return { error: "Unknown door." };
  const cleanText = String(text ?? "").trim();
  if (!cleanText) return { error: "The riddle needs a text." };
  if (cleanText.length > RIDDLE_TEXT_MAX) return { error: `The riddle is too long (${RIDDLE_TEXT_MAX} characters at most).` };
  const list = [...new Set(String(answers ?? "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean))];
  if (list.length === 0) return { error: "Give at least one accepted answer." };
  if (list.length > ANSWERS_MAX) return { error: `${ANSWERS_MAX} answers at most.` };
  if (list.some((answer) => answer.length > ANSWER_MAX)) return { error: `An answer is too long (${ANSWER_MAX} characters at most).` };
  if (list.some((answer) => !normalizeTitle(answer))) return { error: "An answer has no letters or numbers in it." };
  return { riddle: { door, text: cleanText, answers: list } };
}
