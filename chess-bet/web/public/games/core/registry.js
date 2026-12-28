// Game registry: add a game here (plus its folder with game.js and style.css) to show it in «Играть».
import { createTtt } from "../ttt/game.js";
import { createG2048 } from "../g2048/game.js";
import { createSnake } from "../snake/game.js";
import { createMinesweeper } from "../minesweeper/game.js";
import { createPuzzle15 } from "../puzzle15/game.js";

export const GAMES = [
  { id: "ttt", titleKey: "ttt.title", descKey: "ttt.desc", icon: "✕○", style: "../ttt/style.css", factory: createTtt },
  { id: "g2048", titleKey: "g2048.title", descKey: "g2048.desc", icon: "2048", style: "../g2048/style.css", factory: createG2048 },
  { id: "snake", titleKey: "snake.title", descKey: "snake.desc", icon: "◉", style: "../snake/style.css", factory: createSnake },
  { id: "minesweeper", titleKey: "minesweeper.title", descKey: "minesweeper.desc", icon: "✹", style: "../minesweeper/style.css", factory: createMinesweeper },
  { id: "puzzle15", titleKey: "puzzle15.title", descKey: "puzzle15.desc", icon: "▦", style: "../puzzle15/style.css", factory: createPuzzle15 },
];

export function findGame(id) {
  return GAMES.find((g) => g.id === id) || null;
}
