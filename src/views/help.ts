import { GAME_NAME, MAX_NUMBER, RETRY_WAIT_MS } from '../game';
import { app, footer } from '../ui';

/** ボタン名などの短いかぎかっこ内は、途中で改行しない（長い例文は折り返す） */
const keepLabels = (html: string) => html.replace(/「[^」<]{1,12}」/g, (m) => `<span class="label">${m}</span>`);

export function helpView() {
  app.innerHTML = keepLabels(`
    <main class="page narrow help">
      <p class="game-name"><a href="#/">${GAME_NAME}</a></p>
      <h1 class="title">遊び方</h1>
      <p>「${GAME_NAME}」は、<wbr>自分には見えない自分の数字を、<wbr>まわりの人に質問して<wbr>当てるゲームです。<wbr>早く当てた人ほど上の順位になります。</p>
      <figure class="scene">
        <img src="help/scene.svg" width="1200" height="630" alt="その場の3人が、自分の数字を表示したスマートフォンを頭の上に掲げて質問し合っている。後ろにはホストの画面があり、離れた場所の人はビデオ通話で参加している">
      </figure>

      <h2>ルール</h2>
      <ul>
        <li>数字は1から${MAX_NUMBER}まで。<wbr>同じ数字の人はいません</li>
        <li>質問は、<wbr>「はい」か「いいえ」で答えられるものにします</li>
        <li>質問の中で数字を使ってはいけません。<wbr>「50ですか？」<wbr>「50より大きいですか？」<wbr>のような質問はできません。<wbr>数字を何かに見立てて、<wbr>「この数字が万円の給料だったら、多いですか？」<wbr>のように聞きます</li>
        <li>その場で参加する人と、<wbr>離れた場所から参加する人が、<wbr>同じゲームで遊べます</li>
      </ul>

      <h2>ホストの進め方</h2>
      <ol>
        <li>トップページで「ゲームを作る」を押し、<wbr>QRコードの画面を参加者に見せる。<wbr>離れた場所の人には、<wbr>QRコードの下のURLを送ります</li>
        <li>離れた場所から参加した人を、<wbr>グループに分ける。<wbr>「1グループ何人」かを入れて<wbr>「ランダムに分ける」を押すか、<wbr><span class="label">一人ずつ</span>グループを選びます。<wbr>1つのグループには2人以上が必要です。<wbr>知らない名前があれば「外す」で外してください</li>
        <li>全員がそろったら「開始する」を押す。<wbr>全員に同時に数字が配られます</li>
        <li>当てた人から順に、<wbr>ランキングに並びます。<wbr>区切りがよいところで「ゲームを終える」を押す</li>
        <li>続けて遊ぶときは「もう一度遊ぶ」を押す。<wbr>同じQRコードと参加者のまま、<wbr>次のゲームを始められます</li>
      </ol>
      <figure class="shot wide">
        <img src="help/host-lobby.png" width="1200" height="760" alt="開始前のホスト画面。左にQRコード、右に参加者とグループ分けの操作" loading="lazy">
        <figcaption>開始前のホスト画面。<wbr>QRコードを見せ、<wbr>グループを分けてから開始します</figcaption>
      </figure>
      <figure class="shot wide">
        <img src="help/host-playing.png" width="1200" height="400" alt="ゲーム中のホスト画面。経過時間と、当てた順のランキング" loading="lazy">
        <figcaption>ゲーム中のホスト画面。<wbr>当てた人から順に並びます</figcaption>
      </figure>
      <p class="muted">ホストの操作は、<wbr>ゲームを作ったブラウザでしかできません。<wbr>シークレットウィンドウは使わないでください</p>

      <h2>その場で参加する人</h2>
      <ol>
        <li>QRコードを読み取り、<wbr>名前を入れて「その場で参加」を選ぶ</li>
        <li>ゲームが始まると、<wbr>自分の数字が画面に大きく出ます。<wbr>画面を見ずに、<wbr>頭の上に掲げてください。<wbr>スマートフォンを横に向けると、<wbr>数字が大きくなります</li>
        <li>まわりの人に質問し、<wbr>答えだと思う数字を言います。<wbr>当たったかどうかは、<wbr>まわりの人が判定します</li>
        <li>当たったら「当たった」を押してゲームから抜けます</li>
      </ol>
      <div class="shots">
        <figure class="shot">
          <img src="help/offline.png" width="780" height="1328" alt="スマートフォンに大きく表示された自分の数字" loading="lazy">
          <figcaption>頭の上に掲げる画面</figcaption>
        </figure>
      </div>

      <h2>離れた場所から参加する人</h2>
      <ol>
        <li>QRコードかURLから開き、<wbr>名前を入れて「離れた場所から参加」を選ぶ</li>
        <li>ホストがグループを決めるのを待つ。<wbr>決まると、<wbr>同じグループのメンバーが画面に出ます。<wbr>知らない名前がないか確かめてください</li>
        <li>グループのメンバーとビデオ通話などをつなぐ</li>
        <li>ゲームが始まると、<wbr>同じグループの人の数字が見えます。<wbr>自分の数字は出ません</li>
        <li>通話で質問し、<wbr>自分の数字を予想して入力します</li>
        <li>当たれば「当たりました」と出て、<wbr>ゲームから抜けます。<wbr>はずれると、<wbr>${RETRY_WAIT_MS / 1000}秒間は次の予想ができません</li>
      </ol>
      <div class="shots">
        <figure class="shot">
          <img src="help/join.png" width="780" height="1328" alt="参加の画面。名前を入れ、参加のしかたを選ぶ" loading="lazy">
          <figcaption>参加の画面</figcaption>
        </figure>
        <figure class="shot">
          <img src="help/waiting.png" width="780" height="1328" alt="待機中の画面。グループのメンバーが表示されている" loading="lazy">
          <figcaption>グループが決まったところ</figcaption>
        </figure>
        <figure class="shot">
          <img src="help/online.png" width="780" height="880" alt="同じグループの人の数字と、自分の数字を予想する入力欄" loading="lazy">
          <figcaption>仲間の数字を見て予想する</figcaption>
        </figure>
        <figure class="shot">
          <img src="help/hit.png" width="780" height="580" alt="当たりましたという表示と、自分の数字と順位" loading="lazy">
          <figcaption>当たったとき</figcaption>
        </figure>
      </div>

      <h2>困ったとき</h2>
      <ul>
        <li><strong>画面の向きが変わらない</strong>：<wbr>画面の向きは、<wbr>スマートフォンの回転ロックに関係なく<wbr>傾きに合わせて変わります。<wbr>iPhoneでは、<wbr>最初に出る「動きと画面の向き」の確認で<wbr>「許可」を選んでください</li>
        <li><strong>ゲームが始まらない</strong>：<wbr>ホストの画面に、<wbr>開始できない理由が出ています</li>
        <li><strong>グループが決まらない</strong>：<wbr>離れた場所から参加した人のグループは、<wbr>ホストが決めます。<wbr>ホストに伝えてください</li>
        <li><strong>参加の受付が終わっていた</strong>：<wbr>ゲームの途中からは参加できません。<wbr>ホストが「もう一度遊ぶ」を押すと、<wbr>次のゲームから参加できます</li>
        <li><strong>「接続が切れています」と出た</strong>：<wbr>通信が切れていて、<wbr>数字や順位が更新されません。<wbr>電波のよい場所に移ってください。<wbr>つながると表示が消え、<wbr>続きから遊べます</li>
        <li><strong>途中でページを閉じた</strong>：<wbr>同じスマートフォンの同じブラウザで<wbr>開き直すと、<wbr>続きから参加できます</li>
      </ul>
    </main>
    ${footer}`);
  window.scrollTo(0, 0);
}
