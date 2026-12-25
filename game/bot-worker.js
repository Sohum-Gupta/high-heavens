// Lets the computer think beside the page, so that the table keeps moving.
// Gets { view, level } and answers with a choice id on the port it was sent.
import { choose } from "./bot.js";

onmessage = ({ data: { view, level }, ports: [port] }) =>
  port.postMessage(choose(view, { level }));
