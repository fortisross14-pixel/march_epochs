// Lets a rival brain play the human's seat, for tests and balance runs.
import { aiInit } from './ai';
import type { Game } from './game';
export function autopilot(g: Game, aggr?: number) { const n = g.nations[g.me]; if (!n.ai) { aiInit(g, n); if (aggr !== undefined) n.ai!.aggr = aggr; } }
