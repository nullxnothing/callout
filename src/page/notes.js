/**
 * Starter notes for a new callout. A different one is offered for each coin, so two callouts
 * rarely read the same. Every line is an opinion: none of them states a fact about the coin,
 * because pump.fun's callout terms hold you to anything a callout claims.
 *
 * A note you save under More replaces all of this.
 */

/** Where you stand. Posting needs a holding, so these are true for anyone who can post. */
const STANCE = [
  "in this one",
  "holding this",
  "holding some",
  "got a bag",
  "got a bag of this",
  "have a bag here",
  "i'm in",
  "i'm in on this",
  "in on this one",
  "sitting in this one",
  "have a position here",
  "took a position",
  "have some of this",
  "in here",
  "bag secured",
  "riding this one",
  "holding a bit of this",
  "in this with a bag",
  "this one is in my wallet",
  "calling this one",
];

/** What you think of it. */
const TAKE = [
  "this one is good",
  "i like it",
  "like this one",
  "looks good to me",
  "worth a look",
  "one to watch",
  "keeping an eye on it",
  "liking it so far",
  "has my attention",
  "could be fun",
  "let's see where it goes",
  "my kind of play",
  "watching it closely",
  "good feeling about it",
  "fun one",
  "interesting one",
  "like the look of it",
  "think it has legs",
  "curious where it goes",
  "feels right to me",
  "i'm a fan",
  "worth watching",
  "this is the one i like today",
  "can't ignore this one",
];

const JOINS = [", ", ". "];

function build() {
  const all = new Set([...STANCE, ...TAKE]);
  STANCE.forEach((stance, s) => {
    TAKE.forEach((take, t) => {
      // "calling this one, this one is good" reads badly: skip a repeat of "this one".
      if (stance.includes("this one") && take.includes("this one")) return;
      all.add(stance + JOINS[(s + t) % JOINS.length] + take);
    });
  });
  return [...all];
}

export const NOTES = build();

/** A random note that is not the one offered last time. */
export function pickNote(last = "") {
  let note = last;
  while (note === last) note = NOTES[Math.floor(Math.random() * NOTES.length)];
  return note;
}
