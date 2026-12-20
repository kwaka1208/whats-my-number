import QRCode from 'qrcode';
import { ensureUser, serverNow } from '../firebase';
import {
  addGroup,
  assignGroup,
  cleanupGame,
  endGame,
  formatElapsed,
  GAME_NAME,
  type Game,
  makeRandomGroups,
  sortedGroups,
  placeLabel,
  ranking,
  removeGroup,
  removePlayer,
  restartGame,
  startGame,
  startProblem,
  watchGame,
} from '../game';
import { $, app, esc, footer, message, onLeave } from '../ui';

export async function hostView(gid: string) {
  const user = await ensureUser();
  const joinUrl = `${location.origin}${location.pathname}#/join/${gid}`;
  let current: Game | null = null;
  let renderedStatus = '';
  let timer = 0;
  onLeave(() => clearInterval(timer));

  const stop = watchGame(gid, (game) => {
    current = game;
    if (!game) {
      message('このゲームはありません', '片付け済みか、URLが違います', '<a class="button" href="#/">トップへ</a>');
      renderedStatus = '';
      return;
    }
    if (game.host !== user.uid) {
      message('このゲームのホストではありません', 'ゲームを作った端末とブラウザで開いてください');
      renderedStatus = '';
      return;
    }
    if (renderedStatus !== game.status) {
      renderedStatus = game.status;
      skeleton(game);
    }
    update(game);
  });
  onLeave(stop);

  function skeleton(game: Game) {
    clearInterval(timer);
    if (game.status === 'lobby') {
      app.innerHTML = `
        <main class="page host">
          <section class="join-panel">
            <p class="game-name">${GAME_NAME}</p>
            <h1 class="title">参加はこちら</h1>
            <a class="qr" id="qr" href="${esc(joinUrl)}" target="_blank" rel="noopener noreferrer" aria-label="参加用のページを別のタブで開く"></a>
            <p class="join-url">${esc(joinUrl)}</p>
            <p class="code">ゲームコード <strong>${esc(gid)}</strong></p>
            <a class="help-link" href="#/help" target="_blank" rel="noopener">遊び方</a>
          </section>
          <section class="side">
            <h2>参加者 <span id="count"></span></h2>
            <div id="players"></div>
            <div id="online-tools" hidden>
              <h2>オンラインのグループ分け</h2>
              <form id="random-form" class="inline-form group-tool">
                <label class="size-label">1グループ
                  <input id="group-size" type="number" inputmode="numeric" min="2" max="20" value="3" required>
                人</label>
                <button type="submit">ランダムに分ける</button>
              </form>
              <form id="group-form" class="inline-form group-tool">
                <input id="group-name" maxlength="20" placeholder="グループ名を入れて追加" aria-label="グループ名" required>
                <button type="submit">追加</button>
              </form>
            </div>
            <p class="error" id="problem"></p>
            <button class="primary" id="start">開始する</button>
          </section>
        </main>
        ${footer}`;
      QRCode.toString(joinUrl, { type: 'svg', margin: 1, color: { dark: '#202f55', light: '#ffffff' } }).then(
        (svg) => ($('#qr').innerHTML = svg),
      );
      $('#group-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const input = $<HTMLInputElement>('#group-name');
        const name = input.value.trim();
        if (!name) return;
        await addGroup(gid, name);
        input.value = '';
      });
      $('#random-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!current) return;
        const size = Number($<HTMLInputElement>('#group-size').value);
        if (!Number.isInteger(size) || size < 2) return;
        const assigned = Object.values(current.players ?? {}).some((p) => p.groupId);
        if (assigned && !confirm('今のグループ分けを作り直しますか？')) return;
        await makeRandomGroups(gid, current, size);
      });
      app.removeEventListener('click', onClick);
      app.addEventListener('click', onClick);
      app.removeEventListener('change', onChange);
      app.addEventListener('change', onChange);
      onLeave(() => {
        app.removeEventListener('click', onClick);
        app.removeEventListener('change', onChange);
      });
      $('#start').addEventListener('click', async (e) => {
        if (!current || startProblem(current)) return;
        (e.currentTarget as HTMLButtonElement).disabled = true;
        await startGame(gid, current);
      });
    } else {
      app.innerHTML = `
        <main class="page host">
          <section class="board">
            <a class="help-link board-help" href="#/help" target="_blank" rel="noopener">遊び方</a>
            <div class="board-head">
              <p class="elapsed" id="elapsed"></p>
              <p class="remaining" id="remaining"></p>
            </div>
            <ol id="ranking" class="ranking"></ol>
            <div class="actions" id="actions"></div>
          </section>
        </main>
        ${footer}`;
      if (game.status === 'playing') {
        $('#actions').innerHTML = '<button id="end">ゲームを終える</button>';
        $('#end').addEventListener('click', () => {
          if (confirm('ゲームを終えますか？ まだ当てていない人は順位なしになります')) endGame(gid);
        });
        timer = window.setInterval(() => current && tick(current), 1000);
      } else {
        $('#actions').innerHTML = `
          <button class="primary" id="restart">もう一度遊ぶ</button>
          <button id="cleanup">このゲームを片付ける</button>`;
        $('#restart').addEventListener('click', async (e) => {
          if (!current) return;
          (e.currentTarget as HTMLButtonElement).disabled = true;
          await restartGame(gid, current);
        });
        $('#cleanup').addEventListener('click', async () => {
          if (!confirm('参加者と結果のデータを消します。よろしいですか？')) return;
          await cleanupGame(gid);
          location.hash = '#/';
        });
      }
    }
  }

  async function onClick(e: Event) {
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-remove-group],[data-remove-player]');
    if (!target) return;
    if (target.dataset.removeGroup) await removeGroup(gid, target.dataset.removeGroup);
    if (target.dataset.removePlayer && confirm(`${target.dataset.name}さんを参加者から外しますか？`)) {
      await removePlayer(gid, target.dataset.removePlayer);
    }
  }

  async function onChange(e: Event) {
    const select = e.target as HTMLSelectElement;
    if (!select.dataset.assign) return;
    await assignGroup(gid, select.dataset.assign, select.value || null);
  }

  function tick(game: Game) {
    const el = $('#elapsed');
    if (el && game.startedAt) el.textContent = formatElapsed(serverNow() - game.startedAt);
  }

  function update(game: Game) {
    const players = Object.entries(game.players ?? {});
    if (game.status === 'lobby') {
      const groups = sortedGroups(game);
      const offline = players.filter(([, p]) => p.mode === 'offline');
      const online = players.filter(([, p]) => p.mode === 'online');
      $('#count').textContent = players.length ? `${players.length}人` : '';

      const row = ([uid, p]: (typeof players)[number]) => {
        const select =
          p.mode === 'online'
            ? `<select data-assign="${esc(uid)}" aria-label="${esc(p.name)}さんのグループ">
                ${
                  p.groupId && game.groups?.[p.groupId]
                    ? `<option value="${esc(p.groupId)}" selected>移動</option><option value="">未定に戻す</option>`
                    : '<option value="" selected>グループを選ぶ</option>'
                }
                ${groups
                  .filter(([id]) => id !== p.groupId)
                  .map(([id, g]) => `<option value="${esc(id)}">${esc(g.name)}</option>`)
                  .join('')}
              </select>`
            : '';
        return `<li><span>${esc(p.name)}</span><span class="row-tools">${select}<button class="link" data-remove-player="${esc(uid)}" data-name="${esc(p.name)}">外す</button></span></li>`;
      };
      const section = (label: string, items: typeof players, extra = '') =>
        `<h3>${esc(label)}${extra}</h3><ul class="list">${items.map(row).join('')}</ul>`;

      const unassigned = online.filter(([, p]) => !p.groupId || !game.groups?.[p.groupId]);
      $('#players').innerHTML = players.length
        ? [
            offline.length ? section('その場', offline) : '',
            unassigned.length ? section('オンライン（グループ未定）', unassigned) : '',
            ...groups.map(([id, g]) => {
              const members = online.filter(([, p]) => p.groupId === id);
              const remove = members.length
                ? ''
                : ` <button class="link" data-remove-group="${esc(id)}" aria-label="${esc(g.name)}を削除">削除</button>`;
              return section(g.name, members, remove);
            }),
          ].join('')
        : '<p class="muted">QRコードを読み取ると、ここに名前が出ます</p>';
      $('#online-tools').hidden = online.length === 0 && groups.length === 0;

      const problem = startProblem(game);
      $('#problem').textContent = players.length ? (problem ?? '') : '';
      $<HTMLButtonElement>('#start').disabled = !!problem;
      return;
    }

    const ranked = ranking(game);
    const left = players.length - ranked.length;
    $('#remaining').textContent =
      game.status === 'playing' ? (left ? `あと${left}人` : '全員が当てました') : '';
    if (game.status === 'playing') tick(game);
    else $('#elapsed').textContent = '結果';
    $('#ranking').innerHTML = ranked.length
      ? ranked
          .map(
            ({ player, rank }) => `
            <li>
              <span class="rank">${rank}</span>
              <span class="name">${esc(player.name)}</span>
              <span class="place">${esc(placeLabel(game, player))}</span>
              <span class="time">${formatElapsed(player.finishedAt! - game.startedAt!)}</span>
            </li>`,
          )
          .join('')
      : '<li class="muted">当てた人から順に並びます</li>';
  }
}
