// Game registry: add a game here (plus its folder with game.js and style.css) to show it in «Играть».
import { createCartoonChess } from "../cartoonchess/game.js";
import { createTtt } from "../ttt/game.js";
import { createG2048 } from "../g2048/game.js";
import { createSnake } from "../snake/game.js";
import { createMinesweeper } from "../minesweeper/game.js";
import { createPuzzle15 } from "../puzzle15/game.js";
import { createCheckers } from "../checkers/game.js";
import { createSudoku } from "../sudoku/game.js";
import { createReversi } from "../reversi/game.js";
import { createBattleship } from "../battleship/game.js";
import { createTetris } from "../tetris/game.js";
import { createBulls } from "../bulls/game.js";
import { createHangman } from "../hangman/game.js";
import { createSolitaire } from "../solitaire/game.js";
import { createArkanoid } from "../arkanoid/game.js";
import { createBallSort } from "../ballsort/game.js";

export const GAMES = [
  { id: "cartoonchess", titleKey: "cartoonchess.title", descKey: "cartoonchess.desc", icon: "♞", style: "../cartoonchess/style.css", factory: createCartoonChess },
  { id: "ballsort", titleKey: "ballsort.title", descKey: "ballsort.desc", icon: "●●", style: "../ballsort/style.css", factory: createBallSort },
  { id: "ttt", titleKey: "ttt.title", descKey: "ttt.desc", icon: "✕○", style: "../ttt/style.css", factory: createTtt },
  { id: "g2048", titleKey: "g2048.title", descKey: "g2048.desc", icon: "2048", style: "../g2048/style.css", factory: createG2048 },
  { id: "snake", titleKey: "snake.title", descKey: "snake.desc", icon: "◉", style: "../snake/style.css", factory: createSnake },
  { id: "minesweeper", titleKey: "minesweeper.title", descKey: "minesweeper.desc", icon: "✹", style: "../minesweeper/style.css", factory: createMinesweeper },
  { id: "puzzle15", titleKey: "puzzle15.title", descKey: "puzzle15.desc", icon: "▦", style: "../puzzle15/style.css", factory: createPuzzle15 },
  { id: "checkers", titleKey: "checkers.title", descKey: "checkers.desc", icon: "◍", style: "../checkers/style.css", factory: createCheckers },
  { id: "sudoku", titleKey: "sudoku.title", descKey: "sudoku.desc", icon: "▩", style: "../sudoku/style.css", factory: createSudoku },
  { id: "reversi", titleKey: "reversi.title", descKey: "reversi.desc", icon: "◐", style: "../reversi/style.css", factory: createReversi },
  { id: "battleship", titleKey: "battleship.title", descKey: "battleship.desc", icon: "⌖", style: "../battleship/style.css", factory: createBattleship },
  { id: "tetris", titleKey: "tetris.title", descKey: "tetris.desc", icon: "▚", style: "../tetris/style.css", factory: createTetris },
  { id: "bulls", titleKey: "bulls.title", descKey: "bulls.desc", icon: "4?", style: "../bulls/style.css", factory: createBulls },
  { id: "hangman", titleKey: "hangman.title", descKey: "hangman.desc", icon: "A_", style: "../hangman/style.css", factory: createHangman },
  { id: "solitaire", titleKey: "solitaire.title", descKey: "solitaire.desc", icon: "♠", style: "../solitaire/style.css", factory: createSolitaire },
  { id: "arkanoid", titleKey: "arkanoid.title", descKey: "arkanoid.desc", icon: "▬", style: "../arkanoid/style.css", factory: createArkanoid },
];

export function findGame(id) {
  return GAMES.find((g) => g.id === id) || null;
}
