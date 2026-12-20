import { GAME_NAME, MAX_NUMBER, RETRY_WAIT_MS } from '../game';
import { app, footer } from '../ui';

/** ボタン名などのかぎかっこ内は、途中で改行しない */
const keepLabels = (html: string) => html.replace(/「[^」<]+」/g, (m) => `<span class="label">${m}</span>`);

export function helpView() {
  app.innerHTML = keepLabels(`
    <main class="page narrow help">
      <p class="game-name"><a href="#/">${GAME_NAME}</a></p>
      <h1 class="title">遊び方</h1>
      <p>「${GAME_NAME}」は、<wbr>自分には見えない自分の数字を、<wbr>まわりの人に質問して<wbr>当てるゲームです。<wbr>早く当てた人ほど上の順位になります。</p>

      <h2>ルール</h2>
      <ul>
        <li>数字は1から${MAX_NUMBER}まで。<wbr>同じ数字の人はいません</li>
        <li>質問には「はい」か「いいえ」で答えられるものがおすすめです<wbr>（例：「50より大きい？」）</li>
        <li>その場で参加する人と、<wbr>離れた場所から参加する人が、<wbr>同じゲームで遊べます</li>
      </ul>

      <h2>ホストの進め方</h2>
      <ol>
        <li>トップページで「ゲームを作る」を押し、<wbr>QRコードの画面を参加者に見せる</li>
        <li>離れた場所から参加する人がいるときは、<wbr>先にグループを作る。<wbr>1つのグループには2人以上が必要です</li>
        <li>離れた場所から参加した人を、<wbr>参加者一覧で「承認」する</li>
        <li>全員がそろったら「開始する」を押す。<wbr>全員に同時に数字が配られます</li>
        <li>当てた人から順に、<wbr>ランキングに並びます。<wbr>区切りがよいところで「ゲームを終える」を押す</li>
        <li>続けて遊ぶときは「もう一度遊ぶ」を押す。<wbr>同じQRコードと参加者のまま、<wbr>次のゲームを始められます</li>
      </ol>
      <p class="muted">ホストの操作は、<wbr>ゲームを作ったブラウザでしかできません。<wbr>シークレットウィンドウは使わないでください</p>

      <h2>その場で参加する人</h2>
      <ol>
        <li>QRコードを読み取り、<wbr>名前を入れて「その場で参加」を選ぶ</li>
        <li>ゲームが始まると、<wbr>自分の数字が画面に大きく出ます。<wbr>画面を見ずに、<wbr>頭の上に掲げてください</li>
        <li>まわりの人に質問し、<wbr>答えだと思う数字を言います。<wbr>当たったかどうかは、<wbr>まわりの人が判定します</li>
        <li>当たったら「当たった」を押してゲームから抜けます</li>
      </ol>

      <h2>離れた場所から参加する人</h2>
      <ol>
        <li>グループの人とビデオ通話などをつないでおく</li>
        <li>QRコードかURLから開き、<wbr>名前を入れて「離れた場所から参加」と<wbr>自分のグループを選ぶ</li>
        <li>ホストの承認を待つ。<wbr>待っている間に、<wbr>グループのメンバーに知らない名前がないか<wbr>確かめてください</li>
        <li>ゲームが始まると、<wbr>同じグループの人の数字が見えます。<wbr>自分の数字は出ません</li>
        <li>通話で質問し、<wbr>自分の数字を予想して入力します</li>
        <li>当たれば「当たりました」と出て、<wbr>ゲームから抜けます。<wbr>はずれると、<wbr>${RETRY_WAIT_MS / 1000}秒間は次の予想ができません</li>
      </ol>

      <h2>困ったとき</h2>
      <ul>
        <li><strong>画面の向きが変わらない</strong>：<wbr>iPhoneでは、<wbr>最初に出る「動きと画面の向き」の確認で<wbr>「許可」を選んでください</li>
        <li><strong>ゲームが始まらない</strong>：<wbr>ホストの画面に、<wbr>開始できない理由が出ています</li>
        <li><strong>途中でページを閉じた</strong>：<wbr>同じスマートフォンの同じブラウザで<wbr>開き直すと、<wbr>続きから参加できます</li>
      </ul>
    </main>
    ${footer}`);
  window.scrollTo(0, 0);
}
