import { ensureUser } from '../firebase';
import { cleanupOldGames, createGame, GAME_NAME } from '../game';
import { $, app, footer } from '../ui';

export function homeView() {
  app.innerHTML = `
    <main class="page center">
      <h1 class="title">${GAME_NAME}</h1>
      <p class="lead">自分の数字は見えません。<wbr>まわりに質問して当ててください</p>
      <button class="primary" id="create">ゲームを作る</button>
      <a href="#/help">遊び方</a>
      <p class="error" id="error" hidden></p>
    </main>
    ${footer}`;

  $('#create').addEventListener('click', async (e) => {
    const button = e.currentTarget as HTMLButtonElement;
    button.disabled = true;
    try {
      const user = await ensureUser();
      const gid = await createGame(user.uid);
      cleanupOldGames(user.uid).catch(() => {});
      location.hash = `#/host/${gid}`;
    } catch {
      $('#error').hidden = false;
      $('#error').textContent = 'ゲームを作れませんでした。通信状況を確かめて、もう一度お試しください';
      button.disabled = false;
    }
  });
}
