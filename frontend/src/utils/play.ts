import type { DdsWorker } from 'bridge-dds-wasm';

export type Seat = 'N' | 'E' | 'S' | 'W';
export type Suit = 'S' | 'H' | 'D' | 'C';
export type Strain = Suit | 'NT';
export type Hand = Record<Suit, string>;

export const SEATS: Seat[] = ['N', 'E', 'S', 'W'];
export const SUITS: Suit[] = ['S', 'H', 'D', 'C'];
const RANKS = 'AKQJT98765432';

export interface PlayContract {
  strain: Strain;
  declarer: Seat;
  level?: number;
}

/** A contract being played and the cards played so far, as "SA", "HT"… in order. */
export interface Play {
  contract: PlayContract;
  played: string[];
  /** Declarer plays alone, without the trick numbers, against defenders who always play a best card. */
  auto?: boolean;
  /** In auto play, the defenders' hands stay hidden until the hand is played out. */
  hideDefenders?: boolean;
}

export interface Trick {
  cards: string[];
  leader: Seat;
  winner: Seat;
}

export interface Position {
  hands: Record<Seat, Hand>;
  /** Cards held when the current trick began, which is what the solver wants. */
  startHands: Record<Seat, Hand>;
  trick: string[];
  leader: Seat;
  /** Who plays next, null once every card is played. */
  next: Seat | null;
  won: { NS: number; EW: number };
  lastTrick: Trick | null;
  legal: Set<string>;
}

export const nextSeat = (seat: Seat): Seat => SEATS[(SEATS.indexOf(seat) + 1) % 4]!;
export const partner = (seat: Seat): Seat => nextSeat(nextSeat(seat));
export const sideOf = (seat: Seat): 'NS' | 'EW' => (seat === 'N' || seat === 'S' ? 'NS' : 'EW');

/** `Board.deal` holds the hands of N, E, S and W as "AKQ2.K73.T98.654". */
export function handsFromDeal(deal: string[]): Record<Seat, Hand> {
  const hands = {} as Record<Seat, Hand>;
  SEATS.forEach((seat, i) => {
    const [s = '', h = '', d = '', c = ''] = (deal[i] ?? '').split('.');
    hands[seat] = { S: s, H: h, D: d, C: c };
  });
  return hands;
}

const higher = (a: string, b: string) => RANKS.indexOf(a) < RANKS.indexOf(b);

function trickWinner(cards: string[], leader: Seat, strain: Strain): Seat {
  let best = 0;
  cards.forEach((card, i) => {
    const top = cards[best]!;
    if (card[0] === top[0] ? higher(card[1]!, top[1]!) : card[0] === strain) best = i;
  });
  let seat = leader;
  for (let i = 0; i < best; i++) seat = nextSeat(seat);
  return seat;
}

function copyHands(hands: Record<Seat, Hand>): Record<Seat, Hand> {
  return { N: { ...hands.N }, E: { ...hands.E }, S: { ...hands.S }, W: { ...hands.W } };
}

const size = (hand: Hand) => SUITS.reduce((n, s) => n + hand[s].length, 0);

function legalCards(hand: Hand, trick: string[]): Set<string> {
  const led = trick[0]?.[0] as Suit | undefined;
  const suits = led && hand[led] ? [led] : SUITS;
  return new Set(suits.flatMap((s) => [...hand[s]].map((r) => s + r)));
}

/** Replays the cards, stopping at the first one that could not have been played. */
export function position(start: Record<Seat, Hand>, play: Play): Position {
  const hands = copyHands(start);
  let startHands = copyHands(hands);
  let leader = nextSeat(play.contract.declarer);
  let trick: string[] = [];
  let lastTrick: Trick | null = null;
  const won = { NS: 0, EW: 0 };
  const total = size(hands.N);
  let count = 0;

  for (const card of play.played) {
    if (count >= 4 * total) break;
    let seat = leader;
    for (let i = 0; i < trick.length; i++) seat = nextSeat(seat);
    if (!legalCards(hands[seat], trick).has(card)) break;
    const suit = card[0] as Suit;
    hands[seat][suit] = hands[seat][suit].replace(card[1]!, '');
    trick.push(card);
    count++;
    if (trick.length === 4) {
      const winner = trickWinner(trick, leader, play.contract.strain);
      won[sideOf(winner)]++;
      lastTrick = { cards: trick, leader, winner };
      leader = winner;
      trick = [];
      startHands = copyHands(hands);
    }
  }

  let next: Seat | null = leader;
  for (let i = 0; i < trick.length; i++) next = nextSeat(next);
  if (count >= 4 * total) next = null;
  return { hands, startHands, trick, leader, next, won, lastTrick, legal: next ? legalCards(hands[next], trick) : new Set() };
}

/** Who sits where in a trick, for drawing it. */
export function trickSeats(cards: string[], leader: Seat): Partial<Record<Seat, string>> {
  const out: Partial<Record<Seat, string>> = {};
  let seat = leader;
  for (const card of cards) {
    out[seat] = card;
    seat = nextSeat(seat);
  }
  return out;
}

/** The par contract from `Board.minimax` ("4SN420", "5HDE-500"), to start the play from. */
export function contractFromMinimax(minimax?: string): PlayContract | null {
  const m = minimax?.match(/^([1-7])([NSHDC])D?([NESW])/);
  if (!m) return null;
  return { level: Number(m[1]), strain: m[2] === 'N' ? 'NT' : (m[2] as Suit), declarer: m[3] as Seat };
}

const pbn = (hands: Record<Seat, Hand>) => 'N:' + SEATS.map((s) => SUITS.map((suit) => hands[s][suit]).join('.')).join(' ');

/** Total tricks the side to play ends with after each card it may play now. */
export async function cardValues(dds: DdsWorker, play: Play, pos: Position): Promise<Map<string, number>> {
  const { cards } = await dds.solveBoard(pbn(pos.startHands), {
    trump: play.contract.strain,
    leader: pos.leader,
    trick: pos.trick as never,
    solutions: 3,
  });
  const won = pos.won[sideOf(pos.next as Seat)];
  const values = new Map<string, number>();
  for (const c of cards) for (const card of [c.card, ...c.equals]) values.set(card, c.tricks + won);
  return values;
}
