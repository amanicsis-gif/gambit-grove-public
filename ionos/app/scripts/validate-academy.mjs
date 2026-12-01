import { Chess } from "chess.js";
import { ALL_ITEMS, CHAPTERS } from "../src/data/academy.ts";

const failures = [];
const seenIds = new Set();
let exerciseCount = 0;
let lessonCount = 0;

function legalMove(fen, uci) {
  const game = new Chess(fen);
  return game.moves({ verbose: true }).some((move) =>
    `${move.from}${move.to}${move.promotion ?? ""}` === uci,
  );
}

for (const item of ALL_ITEMS) {
  if (seenIds.has(item.id)) failures.push(`Duplicate Academy item id: ${item.id}`);
  seenIds.add(item.id);

  if (item.kind === "lesson") {
    lessonCount++;
    const steps = item.steps ?? [];
    const finalStep = steps.at(-1);
    if (!finalStep?.quiz) {
      failures.push(`${item.id} (${item.title}) has no playable final practice.`);
      continue;
    }
    for (const [stepIndex, step] of steps.entries()) {
      if (!step.quiz) continue;
      exerciseCount++;
      try {
        new Chess(step.quiz.fen);
      } catch (error) {
        failures.push(`${item.id} step ${stepIndex + 1} has an invalid practice position: ${error.message}`);
        continue;
      }
      if (!step.quiz.prompt.trim() || !step.quiz.success.trim() || !step.quiz.hint.trim()) {
        failures.push(`${item.id} step ${stepIndex + 1} is missing prompt, success, or hint feedback.`);
      }
      if (!step.quiz.answers.length) {
        failures.push(`${item.id} step ${stepIndex + 1} has no accepted solution.`);
      }
      for (const answer of step.quiz.answers) {
        if (!legalMove(step.quiz.fen, answer)) {
          failures.push(`${item.id} step ${stepIndex + 1} answer ${answer} is not a legal supported move.`);
        }
      }
    }
  } else {
    exerciseCount++;
    try {
      new Chess(item.fen);
      if (!legalMove(item.fen, item.solution)) {
        failures.push(`${item.id} puzzle solution ${item.solution} is not a legal supported move.`);
      }
    } catch (error) {
      failures.push(`${item.id} has an invalid puzzle position: ${error.message}`);
    }
    if (!item.prompt.trim() || !item.explain.trim()) {
      failures.push(`${item.id} is missing puzzle prompt or explanation.`);
    }
  }
}

for (const chapter of CHAPTERS) {
  if (!chapter.items.length) failures.push(`${chapter.id} has no Academy items.`);
}

if (failures.length) {
  console.error(failures.map((failure) => `- ${failure}`).join("\n"));
  process.exitCode = 1;
} else {
  console.log(`Validated ${lessonCount} guided lessons and ${exerciseCount} legal exercises across ${CHAPTERS.length} chapters.`);
}
