// How to play, on one page. For a friend who has never seen the game.
import { icon } from "./cards.js";

export const GUIDE = `
  <div class="guide"><div>
    <h2>Win</h2>
    <p>Bring the enemy's home from 30 health to 0, or wipe out all of their gods.</p>
    <h2>Your turn</h2>
    <p>You have 3 actions. Whoever starts the game has 2 in the first turn. Spend them in any order, also on the same thing twice:</p>
    <ul>
      <li><b>Bring in a god.</b> Click its card, then a free hex behind your home. Your gods stay on those hexes until two of them have come.</li>
      <li><b>Move.</b> Click the god, then a lit hex, and confirm it. Clicking the hex once more, or Enter, confirms it too. Standing gods, homes, traps, columns and dropped rings are in the way.</li>
      <li><b>Attack.</b> A melee attack hits a hex next to the god. With a range of 2 or more it also shoots, around anything in the way, if the path is short enough.</li>
      <li><b>Play a power,</b> or use the ability that is written on a god's card.</li>
      <li><b>Pick up</b> armor and attack rings that lie next to a god. A god drops them when it falls.</li>
    </ul>
    <p>Then throw away the cards you do not want, and draw up to five. The draw pile is never shuffled again.</p>
    <h2>The rings under a god</h2>
    <ul class="rings">
      <li><span class="health">${icon("health")}</span> Health. With none left the god falls, and is gone at the end of its owner's turn, or as soon as somebody steps on it.</li>
      <li><span class="armor">${icon("armor")}</span> Armor takes 1 off every hit, but not off poison. Two at most.</li>
      <li><span class="attack">${icon("attack")}</span> Attack adds 1 to every hit. Two at most.</li>
      <li><span class="poison">${icon("poison")}</span> Poison takes 1 health each at the start of its owner's turn.</li>
      <li><span class="disabled">${icon("disabled")}</span> A disabled or trapped god cannot spend actions.</li>
    </ul>
    <p>Both players take these rings from one supply, and the row of numbers under the turn shows how many are left. When a card needs more than that, it has to wait, and says so. Rings come back when gods lose health or fall.</p>
    <h2>Good to know</h2>
    <p>Point at any number or sign to read what it means, or tap it on a phone. Hold a button there to read about it. The golden hexes in the middle have no rule of their own.</p>
    <p>Splashes and earthquakes hurt your own side too. Attack the enemy's home whenever you can: it is often the fastest way to win. Undo takes back your last step.</p>
    <p>Skip takes you past the other side's moves, and the round arrow on the left (or the R key) shows their last turn once more. The menu has the speed of moves and a list of keys.</p>
    <p>The map button on the left (or the M key) opens the strategic map: the whole war flat and at a glance. On both, point at any god to see how far it walks and strikes, and at a lit hex to see what would happen there. The warning sign (or D) shows where the enemy can strike next: the number on a hex counts the enemy gods that could walk once and then hit it with an attack. Powers and abilities may still reach further.</p>
  </div></div>`;
