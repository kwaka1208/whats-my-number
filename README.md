# 私の数字はなに？

自分の数字を当てるパーティーゲームのブラウザ版です。各プレイヤーは頭の上に数字を掲げます。自分の数字は見えませんが、他の人からは見えます。まわりに質問して、自分の数字を当ててください。

その場にいる人と、離れた場所にいる人が同じゲームで遊べます。

![その場の3人が頭の上にスマホの数字を掲げ、離れた場所の人はビデオ通話で参加している様子](public/help/scene.svg)

## 遊び方

1. ホストがトップページで「ゲームを作る」を押し、表示されたQRコードを参加者に見せる
2. 参加者はスマホでQRコードを読み取り、名前と参加のしかたを選ぶ
3. 離れた場所から参加した人を、ホストがグループに分ける。1グループの人数を指定してランダムに分けるか、一人ずつグループを選ぶ
4. ホストが「開始する」を押すと、全員に同時に数字が配られる
5. 当てた順に順位がつく。その場の人とオンラインの人を合わせたランキングがホスト画面に出る
6. 続けて遊ぶときは、ホストが「もう一度遊ぶ」を押す。同じURL・同じ参加者のまま、開始前の状態に戻る

| 開始前のホスト画面 | ゲーム中のホスト画面 |
| --- | --- |
| <img src="public/help/host-lobby.png" alt="QRコードと参加者一覧、グループ分けの操作が並ぶホスト画面" width="420"> | <img src="public/help/host-playing.png" alt="経過時間と、当てた人のランキングが並ぶホスト画面" width="420"> |

### その場で参加

- スマホに自分の数字が大きく出るので、頭の上に掲げる
- 画面はスマホの傾きに合わせて回る。回転ロック中でも回る（iPhone では最初に許可が必要）
- 当たったかどうかは、まわりの人が判定する
- 当たったら「当たった」を押してゲームから抜ける

<img src="public/help/offline.png" alt="紺色の画面に白い大きな数字と「当たった」ボタンがあるスマホ画面" width="180">

### 離れた場所から参加

- グループは選ばない。ホストが決めるのを待つ
- 同じグループの人の数字だけが見える。自分の数字は出ない
- 質問はグループごとのビデオ通話などで行う
- 自分の数字を予想して入力すると、当たったかどうかがわかる
- はずれると、30秒間は次の予想ができない

| 参加 | グループが決まった | 仲間の数字を見て予想 | 当たったとき |
| --- | --- | --- | --- |
| <img src="public/help/join.png" alt="名前と参加のしかたを選ぶ画面" width="160"> | <img src="public/help/waiting.png" alt="同じグループのメンバーが表示された待機画面" width="160"> | <img src="public/help/online.png" alt="仲間の数字と予想の入力欄がある画面" width="160"> | <img src="public/help/hit.png" alt="当たりましたと表示された画面" width="160"> |

### ルール

- 数字は1〜100で、重複はありません
- 質問は「はい」か「いいえ」で答えられるものにします
- 質問の中で数字を使ってはいけません。「50ですか？」「50より大きいですか？」のような質問はできません。数字を何かに見立てて、「この数字が万円の給料だったら、多いですか？」のように聞きます
- 参加は開始前だけ受け付けます。途中から来た人は、「もう一度遊ぶ」のあとの次のゲームから参加できます
- 1人だけのグループがあると開始できません
- グループが決まっていない人がいると開始できません
- 開始後はグループを変えられません

### グループをホストが決める理由

離れた場所から参加する人が、もう1台の端末から別の名前で同じグループに入ると、2台目に自分の数字が表示されてしまいます。ログインなしでこれを機械的に見分けることはできないため、グループはホストだけが決められるようにしています。グループに入るまでは、誰の数字も読めません。ランダムに分けた場合も、参加者一覧で知らない名前がないかを確かめてください。待機中の画面には同じグループのメンバーが表示されるので、メンバー同士でも気づけます。

ランダムに分けるときは、「人数 ÷ 1グループの人数」の切り捨てをグループの数にし、余った人は他のグループに1人ずつ足します。1人だけのグループはできません。

## 仕組み

- 画面は静的なWebアプリ（Vite＋TypeScript）で、GitHub Pagesで配信します
- 同期と認証には Firebase の Realtime Database と匿名認証を使います。参加者のログインは不要です
- 次のことは、すべて `database.rules.json` のセキュリティルールで強制しています。判定用のサーバーは使いません
  - オンライン参加者が自分の数字を読めないこと
  - グループをホストだけが決められること、グループに入るまで誰の数字も読めないこと
  - 当たり判定と、はずれたあとの待ち時間
- スマホの画面の向きは、傾きセンサーで読み取って合わせます（`src/orientation.ts`）。ブラウザからは端末の回転ロックを解除できないため、画面の中身を回転させています
- 保存するのは表示名、参加のしかた、グループ、数字、最後に予想した数字、当てた時刻だけです。ホストが「このゲームを片付ける」を押すと消えます

## 自分で立ち上げる

公開までの流れは次の4段階です。作業はすべて、ブラウザと自分のPCで行います。

1. Firebase のプロジェクトを用意する
2. セキュリティルールを反映する
3. GitHub に設定値を登録する
4. GitHub Pages で公開する

### 用意するもの

- Google アカウント（Firebase を使うため）
- このリポジトリ、またはフォークしたリポジトリ
- 手順2をコマンドで行う場合は、PC に [Node.js](https://nodejs.org/) 22 以上と Git

### 1. Firebase のプロジェクトを用意する

[Firebase コンソール](https://console.firebase.google.com/)で、次の順に操作します。無料の Spark プランのままで動きます。

1. 「プロジェクトを作成」から、新しいプロジェクトを作る。Google アナリティクスは不要です
2. 左のメニューの「構築」→「Authentication」を開き、「始める」を押す。「ログイン方法」タブで「匿名」を選び、有効にして保存する
3. 「構築」→「Realtime Database」を開き、「データベースを作成」を押す
   - ロケーションは、参加者に近い地域を選ぶ（日本なら「シンガポール」）
   - セキュリティルールは「ロックモードで開始」を選ぶ。手順2で正しいルールに置き換えます
4. データベースの画面の上部に出る URL（`https://〜.firebasedatabase.app` など）を控える。これが `VITE_FIREBASE_DATABASE_URL` です
5. 左上の歯車から「プロジェクトの設定」を開く。「マイアプリ」でウェブ（`</>` のアイコン）を選び、アプリのニックネームを入れて登録する。Firebase Hosting の設定は不要です
6. 表示された `firebaseConfig` の値を控える

`firebaseConfig` の値と、GitHub に登録する名前の対応は次のとおりです。

| firebaseConfig | GitHub の Variables |
|---|---|
| `apiKey` | `VITE_FIREBASE_API_KEY` |
| `authDomain` | `VITE_FIREBASE_AUTH_DOMAIN` |
| `databaseURL` | `VITE_FIREBASE_DATABASE_URL` |
| `projectId` | `VITE_FIREBASE_PROJECT_ID` |
| `appId` | `VITE_FIREBASE_APP_ID` |

アプリを登録する前にデータベースを作っていないと、`firebaseConfig` に `databaseURL` が出ません。その場合は手順4で控えた URL を使います。

Firebase のウェブ用の設定値は、ブラウザに渡る公開情報です。秘密にする必要はありません。データはセキュリティルールで守ります。

### 2. セキュリティルールを反映する

オンライン参加者が自分の数字を読めないようにする仕組みは、このルールで動いています。反映しないとゲームが正しく動きません。方法は2つあります。

#### 方法A：Firebase コンソールに貼り付ける

ツールのインストールは不要です。

1. Firebase コンソールで「Realtime Database」の「ルール」タブを開く
2. このリポジトリの [`database.rules.json`](database.rules.json) の中身をすべてコピーし、元の内容と置き換えて貼り付ける
3. 「公開」を押す

#### 方法B：自分の PC でコマンドを実行する

ルールをたびたび変えるなら、こちらが楽です。ターミナルで、次のコマンドを順に実行します。

```bash
git clone https://github.com/kwaka1208/whats-my-number.git
```

```bash
cd whats-my-number
```

```bash
npm install
```

Firebase にログインします。ブラウザが開くので、手順1で使った Google アカウントでログインします。

```bash
npx firebase login
```

使う Firebase プロジェクトを選びます。一覧から手順1のプロジェクトを選び、別名を聞かれたら `default` と入れます。選んだ内容は `.firebaserc` に保存されます。このファイルは Git の管理から外してあります。

```bash
npx firebase use --add
```

ルールを反映します。

```bash
npm run deploy:rules
```

`npm error could not determine executable to run` と出たときは、`npm install` が済んでいません。もう一度 `npm install` を実行してください。

ルールを変えたときは、そのたびに反映し直します。アプリの更新でルールも変わっている場合は、ルールを先に反映してからアプリを公開してください。

### 3. GitHub に設定値を登録する

1. GitHub でリポジトリを開き、「Settings」→「Secrets and variables」→「Actions」を開く
2. 「Variables」タブで「New repository variable」を押し、手順1で控えた5つの値を、上の表の名前で1つずつ登録する

「Secrets」ではなく「Variables」に登録します。名前が1文字でも違うと、公開したページが Firebase につながりません。

### 4. GitHub Pages で公開する

1. 「Settings」→「Pages」を開き、「Build and deployment」の Source を「GitHub Actions」にする
2. 「Actions」タブを開き、「Test and deploy」を選んで「Run workflow」を押す。以後は `main` に push するたびに自動で公開されます
3. 終わると、`https://<ユーザー名>.github.io/<リポジトリ名>/` で開けるようになります。URL は「Settings」→「Pages」にも出ます

### うまく動かないとき

- **「ゲームを作れませんでした」と出る**：匿名認証が有効になっているか、Variables の5つの値が正しいかを確かめる。値を直したら、「Run workflow」で公開し直す
- **開始しても数字が出ない、当たりの判定がおかしい、グループに入れられない**：最新のセキュリティルールが反映されているかを、コンソールの「ルール」タブで確かめる。アプリの更新でルールが変わることがあります
- **Actions のデプロイが失敗する**：Pages の Source が「GitHub Actions」になっているかを確かめる

## 開発

```bash
npm install
```

エミュレーターを使うと、Firebase のプロジェクトなしで手元で動かせます。Java 25 以上が必要です。

```bash
npm run emulators
```

別のターミナルで次を実行し、表示された URL を開きます。

```bash
npm run dev:emulator
```

セキュリティルールのテストを実行します。

```bash
npm run test:rules
```

`main` への push と pull request では、GitHub Actions がこのテストとビルドを自動で実行します。

### ファイル構成

| ファイル | 内容 |
|---|---|
| `src/views/home.ts` | トップページ |
| `src/views/host.ts` | ホスト画面（QRコード、グループ分け、ランキング） |
| `src/views/play.ts` | 参加者の画面（参加、待機、数字の表示、予想、結果） |
| `src/views/help.ts` | 遊び方のヘルプページ |
| `src/game.ts` | ゲームのデータの読み書き。ゲーム名、数字の範囲、はずれたあとの待ち時間もここで決めている |
| `src/orientation.ts` | 画面の向きを端末の傾きに合わせる |
| `database.rules.json` | Realtime Database のセキュリティルール |
| `tests/rules.test.ts` | セキュリティルールのテスト |
| `public/help/` | 遊び方のページとREADMEで使う絵とスクリーンショット。絵（`scene.svg`）はSVGを直接編集する |

## OGP画像

SNSでシェアしたときの画像は `public/og.png` です。元データは `design/og.svg` にあります。直すときは SVG を直してから、PNG を書き出し直してください。PNG を直接書き換えないでください。

書き出しには、Noto Sans CJK JP（または Noto Sans JP）が入った環境を使います。Mac なら次のコマンドで書き出せます。

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --screenshot=public/og.png --window-size=1200,630 --hide-scrollbars design/og.svg
```

画像の URL は、公開時に GitHub Pages の URL から組み立てます。

## ライセンス

MIT
