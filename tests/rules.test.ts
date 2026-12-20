import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { get, ref, serverTimestamp, set, update } from 'firebase/database';

let env: RulesTestEnvironment;
const G = 'GAME01';

const db = (uid: string) => env.authenticatedContext(uid).database();

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-headnumber',
    database: {
      host: '127.0.0.1',
      port: 9000,
      rules: readFileSync('database.rules.json', 'utf8'),
    },
  });
});

afterAll(async () => {
  await env.cleanup();
});

beforeEach(async () => {
  await env.clearDatabase();
});

async function lobby() {
  const host = db('host');
  await assertSucceeds(
    set(ref(host, `games/${G}`), { host: 'host', status: 'lobby', createdAt: serverTimestamp() }),
  );
  await assertSucceeds(set(ref(host, `games/${G}/groups/g1`), { name: 'A' }));
  await assertSucceeds(
    set(ref(db('off'), `games/${G}/players/off`), { name: 'オフ', mode: 'offline', joinedAt: serverTimestamp() }),
  );
  for (const uid of ['on1', 'on2']) {
    await assertSucceeds(
      set(ref(db(uid), `games/${G}/players/${uid}`), { name: uid, mode: 'online', joinedAt: serverTimestamp() }),
    );
    await assertSucceeds(set(ref(host, `games/${G}/players/${uid}/groupId`), 'g1'));
  }
}

async function start() {
  await assertSucceeds(
    update(ref(db('host')), {
      [`games/${G}/status`]: 'playing',
      [`games/${G}/startedAt`]: serverTimestamp(),
      [`numbers/${G}`]: { off: 10, on1: 20, on2: 30 },
    }),
  );
}

describe('ゲームの作成と参加', () => {
  it('他人の名前でゲームは作れない', async () => {
    await assertFails(
      set(ref(db('a'), `games/${G}`), { host: 'b', status: 'lobby', createdAt: serverTimestamp() }),
    );
  });

  it('存在しないグループには入れられない', async () => {
    await lobby();
    await assertFails(set(ref(db('host'), `games/${G}/players/on1/groupId`), 'nope'));
  });

  it('他人の参加情報は書けない', async () => {
    await lobby();
    await assertFails(set(ref(db('on1'), `games/${G}/players/off/name`), 'のっとり'));
  });

  it('開始前に終了時刻を仕込めない', async () => {
    await lobby();
    await assertFails(set(ref(db('off'), `games/${G}/players/off/finishedAt`), serverTimestamp()));
  });

  it('ホスト以外は開始できない', async () => {
    await lobby();
    await assertFails(set(ref(db('on1'), `games/${G}/status`), 'playing'));
    await assertFails(set(ref(db('on1'), `numbers/${G}`), { on1: 1 }));
  });

  it('開始後は参加できず、モードも変えられない', async () => {
    await lobby();
    await start();
    await assertFails(
      set(ref(db('late'), `games/${G}/players/late`), { name: 'late', mode: 'offline', joinedAt: serverTimestamp() }),
    );
    await assertFails(set(ref(db('on1'), `games/${G}/players/on1/mode`), 'offline'));
  });
});

describe('数字の見え方', () => {
  it('オフラインの人は自分の数字だけ読める', async () => {
    await lobby();
    await start();
    expect((await assertSucceeds(get(ref(db('off'), `numbers/${G}/off`)))).val()).toBe(10);
    await assertFails(get(ref(db('off'), `numbers/${G}/on1`)));
  });

  it('オンラインの人は自分の数字を読めず、同じグループの人の数字は読める', async () => {
    await lobby();
    await start();
    await assertFails(get(ref(db('on1'), `numbers/${G}/on1`)));
    expect((await assertSucceeds(get(ref(db('on1'), `numbers/${G}/on2`)))).val()).toBe(30);
    await assertFails(get(ref(db('on1'), `numbers/${G}/off`)));
    await assertFails(get(ref(db('on1'), `numbers/${G}`)));
  });

  it('ホストも数字を読めない', async () => {
    await lobby();
    await start();
    await assertFails(get(ref(db('host'), `numbers/${G}/off`)));
  });

  it('ゲーム終了後は自分の数字を読める', async () => {
    await lobby();
    await start();
    await assertSucceeds(set(ref(db('host'), `games/${G}/status`), 'ended'));
    expect((await assertSucceeds(get(ref(db('on1'), `numbers/${G}/on1`)))).val()).toBe(20);
  });
});

describe('グループ分け', () => {
  it('参加者は自分でグループを選べない', async () => {
    await lobby();
    await assertFails(set(ref(db('on1'), `games/${G}/players/on1/groupId`), 'g1'));
    await assertFails(
      set(ref(db('x'), `games/${G}/players/x`), {
        name: 'x',
        mode: 'online',
        groupId: 'g1',
        joinedAt: serverTimestamp(),
      }),
    );
  });

  it('グループに入っていない人は、誰の数字も読めない', async () => {
    await lobby();
    await assertSucceeds(
      set(ref(db('spy'), `games/${G}/players/spy`), { name: 'spy', mode: 'online', joinedAt: serverTimestamp() }),
    );
    await assertSucceeds(
      update(ref(db('host')), {
        [`games/${G}/status`]: 'playing',
        [`games/${G}/startedAt`]: serverTimestamp(),
        [`numbers/${G}`]: { off: 10, on1: 20, on2: 30, spy: 40 },
      }),
    );
    await assertFails(get(ref(db('spy'), `numbers/${G}/on1`)));
    await assertSucceeds(get(ref(db('on1'), `numbers/${G}/on2`)));
  });

  it('ホストはグループを作り直して、まとめて割り当てられる', async () => {
    await lobby();
    await assertSucceeds(
      update(ref(db('host')), {
        [`games/${G}/groups/g1`]: null,
        [`games/${G}/groups/n1`]: { name: 'グループ1' },
        [`games/${G}/players/on1/groupId`]: 'n1',
        [`games/${G}/players/on2/groupId`]: 'n1',
      }),
    );
  });

  it('開始後はグループを変えられない', async () => {
    await lobby();
    await assertSucceeds(set(ref(db('host'), `games/${G}/groups/g2`), { name: 'B' }));
    await start();
    await assertFails(set(ref(db('host'), `games/${G}/players/on1/groupId`), 'g2'));
  });
});

describe('もう一度遊ぶ', () => {
  it('ホストは終了後に開始前の状態へ戻し、また数字を配れる', async () => {
    await lobby();
    await start();
    await assertSucceeds(set(ref(db('off'), `games/${G}/players/off/finishedAt`), serverTimestamp()));
    await assertSucceeds(set(ref(db('host'), `games/${G}/status`), 'ended'));
    await assertSucceeds(
      update(ref(db('host')), {
        [`games/${G}/status`]: 'lobby',
        [`games/${G}/startedAt`]: null,
        [`numbers/${G}`]: null,
        [`games/${G}/players/off/finishedAt`]: null,
      }),
    );
    await start();
    expect((await get(ref(db('off'), `numbers/${G}/off`))).val()).toBe(10);
  });

  it('ホスト以外は開始前に戻せない', async () => {
    await lobby();
    await start();
    await assertSucceeds(set(ref(db('host'), `games/${G}/status`), 'ended'));
    await assertFails(set(ref(db('on1'), `games/${G}/status`), 'lobby'));
  });
});

describe('抜けるとき', () => {
  it('オフラインの人はボタンで抜けられる', async () => {
    await lobby();
    await start();
    await assertSucceeds(set(ref(db('off'), `games/${G}/players/off/finishedAt`), serverTimestamp()));
    await assertFails(set(ref(db('off'), `games/${G}/players/off/finishedAt`), serverTimestamp()));
  });

  it('オンラインの人は予想を外すと抜けられず、30秒は次の予想ができない', async () => {
    await lobby();
    await start();
    const on1 = db('on1');
    await assertFails(set(ref(on1, `games/${G}/players/on1/finishedAt`), serverTimestamp()));
    await assertSucceeds(set(ref(on1, `games/${G}/players/on1/guess`), { value: 5, at: serverTimestamp() }));
    await assertFails(set(ref(on1, `games/${G}/players/on1/finishedAt`), serverTimestamp()));
    await assertFails(set(ref(on1, `games/${G}/players/on1/guess`), { value: 20, at: serverTimestamp() }));
  });

  it('オンラインの人は当てると抜けられる', async () => {
    await lobby();
    await start();
    const on2 = db('on2');
    await assertSucceeds(set(ref(on2, `games/${G}/players/on2/guess`), { value: 30, at: serverTimestamp() }));
    await assertSucceeds(set(ref(on2, `games/${G}/players/on2/finishedAt`), serverTimestamp()));
  });

  it('時刻を偽って予想の待ち時間を飛ばせない', async () => {
    await lobby();
    await start();
    await assertFails(set(ref(db('on1'), `games/${G}/players/on1/guess`), { value: 5, at: 0 }));
  });

  it('ホストは片付けでゲームと数字を消せる', async () => {
    await lobby();
    await start();
    await assertSucceeds(update(ref(db('host')), { [`games/${G}`]: null, [`numbers/${G}`]: null }));
  });
});
