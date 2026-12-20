import { ensureUser, serverNow } from '../firebase';
import {
  finishOffline,
  formatElapsed,
  GAME_NAME,
  type Game,
  joinGame,
  MAX_NUMBER,
  type Mode,
  placeLabel,
  ranking,
  removePlayer,
  RETRY_WAIT_MS,
  submitGuess,
  watchGame,
  watchNumber,
} from '../game';
import { startAutoRotate } from '../orientation';
import { $, app, esc, keepScreenOn, message, onLeave } from '../ui';

const NAME_KEY = 'headnumber:name';

export async function playView(gid: string) {
  onLeave(startAutoRotate());
  const user = await ensureUser();
  const me = user.uid;
  let game: Game | null = null;
  let screen = '';
  let timer = 0;
  let missShown = false;
  onLeave(() => clearInterval(timer));

  /** 同じグループの人の数字（オンライン参加のとき） */
  const numbers = new Map<string, number | null>();
  const numberWatches = new Map<string, () => void>();
  onLeave(() => numberWatches.forEach((stop) => stop()));
  let myNumber: number | null = null;
  let stopMyNumber: (() => void) | null = null;
  onLeave(() => stopMyNumber?.());

  const stop = watchGame(gid, (g) => {
    game = g;
    render();
  });
  onLeave(stop);

  function screenOf(g: Game | null): string {
    if (!g) return 'missing';
    const p = g.players?.[me];
    if (!p) return g.status === 'lobby' ? 'join' : 'closed';
    if (g.status === 'lobby') return 'waiting';
    if (p.finishedAt) return 'finished';
    if (g.status === 'ended') return 'ended';
    return p.mode === 'offline' ? 'offline' : 'online';
  }

  function render() {
    const next = screenOf(game);
    if (next !== screen) {
      screen = next;
      clearInterval(timer);
      buildScreen(next);
    }
    if (game) updateScreen(game);
  }

  function watchMyNumber() {
    if (stopMyNumber) return;
    stopMyNumber = watchNumber(gid, me, (n) => {
      myNumber = n;
      if (game) updateScreen(game);
    });
  }

  function resetNumberWatches() {
    numberWatches.forEach((stopWatch) => stopWatch());
    numberWatches.clear();
    numbers.clear();
    stopMyNumber?.();
    stopMyNumber = null;
    myNumber = null;
  }

  function buildScreen(name: string) {
    switch (name) {
      case 'missing':
        return message('ゲームが見つかりません', 'QRコードをもう一度読み取ってください');
      case 'closed':
        return message('参加の受付は終わりました', 'ゲームはすでに始まっています');
      case 'join':
        return buildJoin();
      case 'waiting':
        resetNumberWatches(); // もう一度遊ぶときは、前の回の購読を外して読み直す
        app.innerHTML = `
          <main class="page center">
            <p class="muted" id="where"></p>
            <h1 class="title" id="my-name"></h1>
            <p class="lead" id="wait-message"></p>
            <div class="mates" id="mates" hidden>
              <h2>グループのメンバー</h2>
              <ul class="list" id="mate-list"></ul>
              <p class="muted">知らない名前があれば、<wbr>ホストに伝えてください</p>
            </div>
            <button class="link" id="cancel">参加をやめる</button>
          </main>`;
        $('#cancel').addEventListener('click', () => removePlayer(gid, me));
        return;
      case 'offline':
        app.innerHTML = `
          <main class="number-screen">
            <p class="number" id="number" aria-live="polite"></p>
            <button class="hit" id="hit">当たった</button>
          </main>`;
        keepScreenOn();
        watchMyNumber();
        $('#hit').addEventListener('click', () => {
          if (confirm('当たりましたか？ ゲームから抜けます')) finishOffline(gid, me);
        });
        return;
      case 'online':
        return buildOnline();
      case 'finished':
      case 'ended':
        app.innerHTML = `
          <main class="page center">
            <h1 class="title" id="result-title"></h1>
            <p class="result-number" id="result-number"></p>
            <p class="lead" id="result-rank"></p>
            <ol class="ranking compact" id="ranking" hidden></ol>
          </main>`;
        if (name === 'ended' || game?.players?.[me]?.mode === 'offline') watchMyNumber();
        return;
    }
  }

  function buildJoin() {
    app.innerHTML = `
      <main class="page narrow">
        <p class="game-name">${GAME_NAME}</p>
        <h1 class="title">ゲームに参加</h1>
        <form id="join-form" class="form">
          <label>名前
            <input id="name" maxlength="20" autocomplete="nickname" required>
          </label>
          <fieldset>
            <legend>参加のしかた</legend>
            <label class="choice">
              <input type="radio" name="mode" value="offline" checked>
              <span><strong>その場で参加</strong><br>自分の数字が画面に大きく出ます。<wbr>頭の上に掲げてください</span>
            </label>
            <label class="choice">
              <input type="radio" name="mode" value="online">
              <span><strong>離れた場所から参加</strong><br>同じグループの人の数字が見えます。<wbr>自分の数字を予想して入力します</span>
            </label>
          </fieldset>
          <label id="group-field" hidden>グループ
            <select id="group"></select>
          </label>
          <p class="error" id="join-error"></p>
          <button class="primary" type="submit" id="join">参加する</button>
        </form>
      </main>`;
    const nameInput = $<HTMLInputElement>('#name');
    nameInput.value = localStorage.getItem(NAME_KEY) ?? '';
    app.querySelectorAll('input[name="mode"]').forEach((el) => el.addEventListener('change', () => game && updateJoin(game)));
    $('#join-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = nameInput.value.trim();
      const mode = ($<HTMLInputElement>('input[name="mode"]:checked')).value as Mode;
      const groupId = $<HTMLSelectElement>('#group').value;
      if (!name) return;
      if (mode === 'online' && !groupId) return;
      localStorage.setItem(NAME_KEY, name);
      $<HTMLButtonElement>('#join').disabled = true;
      try {
        await joinGame(gid, me, name, mode, groupId);
      } catch {
        $('#join-error').textContent = '参加できませんでした。もう一度お試しください';
        $<HTMLButtonElement>('#join').disabled = false;
      }
    });
  }

  function updateJoin(g: Game) {
    const mode = ($<HTMLInputElement>('input[name="mode"]:checked')).value;
    const groups = Object.entries(g.groups ?? {});
    const select = $<HTMLSelectElement>('#group');
    const selected = select.value;
    select.innerHTML = groups.map(([id, gr]) => `<option value="${esc(id)}">${esc(gr.name)}</option>`).join('');
    if (groups.some(([id]) => id === selected)) select.value = selected;
    $('#group-field').hidden = mode !== 'online';
    const noGroup = mode === 'online' && groups.length === 0;
    $('#join-error').textContent = noGroup ? 'グループがまだありません。ホストに作ってもらってください' : '';
    $<HTMLButtonElement>('#join').disabled = noGroup;
  }

  function buildOnline() {
    missShown = false;
    app.innerHTML = `
      <main class="page narrow">
        <p class="muted" id="group-name"></p>
        <h1 class="title">みんなの数字</h1>
        <ul class="members" id="members"></ul>
        <form id="guess-form" class="guess">
          <label for="guess">自分の数字は？</label>
          <div class="inline-form">
            <input id="guess" type="number" inputmode="numeric" min="1" max="${MAX_NUMBER}" required>
            <button class="primary" type="submit" id="guess-button">予想する</button>
          </div>
          <p class="feedback" id="feedback" aria-live="polite"></p>
        </form>
      </main>`;
    $('#guess-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = $<HTMLInputElement>('#guess');
      const value = Number(input.value);
      if (!Number.isInteger(value) || value < 1 || value > MAX_NUMBER) {
        $('#feedback').textContent = `1から${MAX_NUMBER}までの数字を入れてください`;
        return;
      }
      $<HTMLButtonElement>('#guess-button').disabled = true;
      const result = await submitGuess(gid, me, value);
      if (result !== 'hit') {
        missShown = result === 'miss';
        input.value = '';
        if (game) updateOnline(game);
      }
    });
    timer = window.setInterval(() => game && updateCooldown(game), 1000);
  }

  function updateCooldown(g: Game) {
    const guess = g.players?.[me]?.guess;
    const wait = guess ? guess.at + RETRY_WAIT_MS - serverNow() : 0;
    const button = $<HTMLButtonElement>('#guess-button');
    if (!button) return;
    button.disabled = wait > 0;
    const feedback = $('#feedback');
    if (wait > 0) {
      const sec = Math.ceil(wait / 1000);
      feedback.textContent = missShown
        ? `はずれです。${sec}秒後にもう一度予想できます`
        : `${sec}秒後に予想できます`;
    } else if (feedback.textContent?.includes('秒後')) {
      feedback.textContent = missShown ? 'はずれでした。もう一度予想できます' : '';
    }
  }

  function updateOnline(g: Game) {
    const p = g.players![me];
    const mates = Object.entries(g.players ?? {}).filter(
      ([uid, m]) => uid !== me && m.mode === 'online' && m.groupId === p.groupId,
    );
    for (const [uid] of mates) {
      if (!numberWatches.has(uid)) {
        numberWatches.set(
          uid,
          watchNumber(gid, uid, (n) => {
            numbers.set(uid, n);
            if (game && screen === 'online') updateOnline(game);
          }),
        );
      }
    }
    $('#group-name').textContent = `${placeLabel(g, p)}　${p.name}`;
    $('#members').innerHTML = mates
      .map(
        ([uid, m]) => `
        <li class="${m.finishedAt ? 'done' : ''}">
          <span class="name">${esc(m.name)}</span>
          <span class="value">${esc(numbers.get(uid) ?? '…')}</span>
          ${m.finishedAt ? '<span class="tag">当てました</span>' : ''}
        </li>`,
      )
      .join('');
    updateCooldown(g);
  }

  function updateScreen(g: Game) {
    const p = g.players?.[me];
    switch (screen) {
      case 'join':
        return updateJoin(g);
      case 'waiting':
        $('#my-name').textContent = p!.name;
        $('#where').textContent = p!.mode === 'offline' ? 'その場で参加' : `${placeLabel(g, p!)}で参加`;
        $('#wait-message').textContent =
          p!.mode === 'online' && !p!.approved ? 'ホストの承認を待っています' : 'ホストが開始すると、すぐに始まります';
        $('#mates').hidden = p!.mode !== 'online';
        if (p!.mode === 'online') {
          $('#mate-list').innerHTML = Object.entries(g.players ?? {})
            .filter(([, m]) => m.mode === 'online' && m.groupId === p!.groupId)
            .map(
              ([uid, m]) =>
                `<li><span>${esc(m.name)}${uid === me ? '（あなた）' : ''}</span>${
                  m.approved ? '' : '<span class="pending">承認待ち</span>'
                }</li>`,
            )
            .join('');
        }
        return;
      case 'offline':
        $('#number').textContent = myNumber == null ? '' : String(myNumber);
        return;
      case 'online':
        return updateOnline(g);
      case 'finished':
      case 'ended': {
        const ranked = ranking(g);
        const mine = ranked.find((r) => r.uid === me);
        const shown = p!.mode === 'online' && p!.finishedAt ? p!.guess?.value : myNumber;
        $('#result-title').textContent = mine ? '当たりました' : 'ゲーム終了';
        $('#result-number').textContent = shown == null ? '' : String(shown);
        // 終了後は全体の順位表に自分の順位も出るので、ここでは繰り返さない
        $('#result-rank').textContent = !mine
          ? 'あなたの数字でした'
          : g.status === 'ended'
            ? ''
            : `${mine.rank}位（${formatElapsed(p!.finishedAt! - g.startedAt!)}）`;
        const list = $('#ranking');
        list.hidden = g.status !== 'ended';
        list.innerHTML = ranked
          .map(
            (r) => `
            <li class="${r.uid === me ? 'me' : ''}">
              <span class="rank">${r.rank}</span>
              <span class="name">${esc(r.player.name)}</span>
              <span class="place">${esc(placeLabel(g, r.player))}</span>
            </li>`,
          )
          .join('');
        return;
      }
    }
  }
}
