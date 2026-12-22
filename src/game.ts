import { get, onValue, ref, remove, runTransaction, serverTimestamp, set, update } from 'firebase/database';
import { db, serverNow } from './firebase';

export type Mode = 'offline' | 'online';
export type Status = 'lobby' | 'playing' | 'ended';

export interface Player {
  name: string;
  mode: Mode;
  /** オンライン参加者のグループ。ホストだけが決められる */
  groupId?: string;
  joinedAt: number;
  finishedAt?: number;
  guess?: { value: number; at: number };
}

export interface Game {
  host: string;
  status: Status;
  createdAt: number;
  startedAt?: number;
  groups?: Record<string, { name: string }>;
  players?: Record<string, Player>;
}

export const GAME_NAME = '私の数字はなに？';
export const MAX_NUMBER = 100;
export const RETRY_WAIT_MS = 30_000;
/** ホストが新しくゲームを作るとき、これより前に作った自分のゲームを消す */
export const KEEP_GAME_MS = 12 * 60 * 60 * 1000;
const HOSTED_KEY = 'hostedGames';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const randomCode = (length: number) =>
  Array.from(crypto.getRandomValues(new Uint32Array(length)), (n) => CODE_CHARS[n % CODE_CHARS.length]).join('');

export async function createGame(uid: string): Promise<string> {
  for (let i = 0; i < 5; i++) {
    const gid = randomCode(6);
    try {
      await set(ref(db, `games/${gid}`), { host: uid, status: 'lobby', createdAt: serverTimestamp() });
      saveHosted([...loadHosted(), gid]);
      return gid;
    } catch {
      // 同じコードがすでに使われていたときは作り直す
    }
  }
  throw new Error('ゲームを作れませんでした');
}

function loadHosted(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(HOSTED_KEY) ?? '[]');
    return Array.isArray(list) ? list.filter((g) => typeof g === 'string') : [];
  } catch {
    return [];
  }
}

const saveHosted = (list: string[]) => localStorage.setItem(HOSTED_KEY, JSON.stringify([...new Set(list)]));

/**
 * このブラウザで作ったゲームのうち、片付け忘れて古くなったものを消す。
 * サーバー側の処理を使わずにデータが残り続けないようにするため。
 */
export async function cleanupOldGames(uid: string) {
  const keep: string[] = [];
  for (const gid of loadHosted()) {
    try {
      const game: Game | null = (await get(ref(db, `games/${gid}`))).val();
      if (!game || game.host !== uid) continue;
      if (serverNow() - game.createdAt > KEEP_GAME_MS) await cleanupGame(gid);
      else keep.push(gid);
    } catch {
      keep.push(gid);
    }
  }
  saveHosted(keep);
}

export function watchGame(gid: string, callback: (game: Game | null) => void) {
  return onValue(ref(db, `games/${gid}`), (snap) => callback(snap.val()));
}

export function watchNumber(gid: string, uid: string, callback: (n: number | null) => void) {
  return onValue(
    ref(db, `numbers/${gid}/${uid}`),
    (snap) => callback(snap.val()),
    () => callback(null),
  );
}

export const addGroup = (gid: string, name: string) =>
  set(ref(db, `games/${gid}/groups/g${randomCode(5)}`), { name });

export const removeGroup = (gid: string, groupId: string) => remove(ref(db, `games/${gid}/groups/${groupId}`));

export const joinGame = (gid: string, uid: string, name: string, mode: Mode) =>
  set(ref(db, `games/${gid}/players/${uid}`), { name, mode, joinedAt: serverTimestamp() });

/** オンライン参加者をグループに入れる。null でグループから外す */
export const assignGroup = (gid: string, uid: string, groupId: string | null) =>
  set(ref(db, `games/${gid}/players/${uid}/groupId`), groupId);

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * オンライン参加者を、1グループあたり size 人ずつランダムに分ける。
 * グループの数は「人数 ÷ size」の切り捨てにし、余った人は他のグループに1人ずつ足す。
 * こうすると、1人だけのグループができない。今あるグループは作り直す。
 */
export function makeRandomGroups(gid: string, game: Game, size: number) {
  const online = shuffle(
    Object.entries(game.players ?? {})
      .filter(([, p]) => p.mode === 'online')
      .map(([uid]) => uid),
  );
  const count = Math.max(1, Math.floor(online.length / size));
  const ids = Array.from({ length: count }, () => `g${randomCode(5)}`);
  const changes: Record<string, unknown> = {};
  for (const old of Object.keys(game.groups ?? {})) changes[`games/${gid}/groups/${old}`] = null;
  ids.forEach((id, i) => (changes[`games/${gid}/groups/${id}`] = { name: `グループ${i + 1}` }));
  online.forEach((uid, i) => (changes[`games/${gid}/players/${uid}/groupId`] = ids[i % count]));
  return update(ref(db), changes);
}

export const removePlayer = (gid: string, uid: string) => remove(ref(db, `games/${gid}/players/${uid}`));

/** 参加者に重複なしで数字を配り、同時にゲームを開始する */
export function startGame(gid: string, game: Game) {
  const uids = Object.keys(game.players ?? {});
  const pool = shuffle(Array.from({ length: MAX_NUMBER }, (_, i) => i + 1));
  const numbers = Object.fromEntries(uids.map((uid, i) => [uid, pool[i]]));
  return update(ref(db), {
    [`games/${gid}/status`]: 'playing',
    [`games/${gid}/startedAt`]: serverTimestamp(),
    [`numbers/${gid}`]: numbers,
  });
}

export const endGame = (gid: string) => set(ref(db, `games/${gid}/status`), 'ended');

/** 同じ参加者・グループのまま、開始前の状態に戻す */
export function restartGame(gid: string, game: Game) {
  const changes: Record<string, null | string> = {
    [`games/${gid}/status`]: 'lobby',
    [`games/${gid}/startedAt`]: null,
    [`numbers/${gid}`]: null,
  };
  for (const uid of Object.keys(game.players ?? {})) {
    changes[`games/${gid}/players/${uid}/finishedAt`] = null;
    changes[`games/${gid}/players/${uid}/guess`] = null;
  }
  return update(ref(db), changes);
}

export const cleanupGame = (gid: string) => update(ref(db), { [`games/${gid}`]: null, [`numbers/${gid}`]: null });

export const finishOffline = (gid: string, uid: string) =>
  set(ref(db, `games/${gid}/players/${uid}/finishedAt`), serverTimestamp());

/**
 * オンライン参加者の予想。自分の数字は読めないので、
 * 「正解のときだけ終了時刻を書き込める」というルールで当たりを判定する。
 */
export async function submitGuess(gid: string, uid: string, value: number): Promise<'hit' | 'miss' | 'wait'> {
  const base = `games/${gid}/players/${uid}`;
  try {
    await writeConfirmed(`${base}/guess`, { value, at: serverTimestamp() });
  } catch {
    return 'wait';
  }
  try {
    await writeConfirmed(`${base}/finishedAt`, serverTimestamp());
    return 'hit';
  } catch {
    return 'miss';
  }
}

/**
 * サーバーが受け付けてから画面に反映する書き込み。
 * 通常の set は先に手元へ反映され、ルールで拒否されると取り消されるため、
 * 外れたのに一瞬「当たりました」が出てしまう。
 */
async function writeConfirmed(path: string, value: unknown) {
  const result = await runTransaction(ref(db, path), () => value, { applyLocally: false });
  if (!result.committed) throw new Error('not committed');
}

export async function gameExists(gid: string) {
  return (await get(ref(db, `games/${gid}/status`))).exists();
}

export interface Ranked {
  uid: string;
  player: Player;
  rank: number;
}

export function ranking(game: Game): Ranked[] {
  return Object.entries(game.players ?? {})
    .filter(([, p]) => p.finishedAt)
    .sort(([, a], [, b]) => a.finishedAt! - b.finishedAt!)
    .map(([uid, player], i) => ({ uid, player, rank: i + 1 }));
}

/** 開始前に直す必要があることを返す。問題なければ null */
export function startProblem(game: Game): string | null {
  const players = Object.values(game.players ?? {});
  if (players.length === 0) return '参加者がまだいません';
  if (players.length > MAX_NUMBER) return `参加できるのは${MAX_NUMBER}人までです`;
  if (players.some((p) => p.mode === 'online' && !p.groupId)) return 'グループが決まっていない人がいます';
  for (const [groupId, group] of Object.entries(game.groups ?? {})) {
    const count = players.filter((p) => p.mode === 'online' && p.groupId === groupId).length;
    if (count === 1) return `グループ「${group.name}」が1人です。2人以上にしてください`;
  }
  return null;
}

/** グループを名前順に並べる（「グループ2」が「グループ10」より前に来るよう、数字は数として比べる） */
export const sortedGroups = (game: Game) =>
  Object.entries(game.groups ?? {}).sort(([, a], [, b]) => a.name.localeCompare(b.name, 'ja', { numeric: true }));

export const placeLabel = (game: Game, p: Player) =>
  p.mode === 'offline' ? 'その場' : (game.groups?.[p.groupId ?? '']?.name ?? 'オンライン');

export function formatElapsed(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
