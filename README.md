# headnumber

自分の数字を当てるパーティーゲームのブラウザ版です。各プレイヤーは頭の上に数字を掲げます。自分の数字は見えませんが、他の人からは見えます。まわりに質問して、自分の数字を当ててください。

その場にいる人と、離れた場所にいる人が同じゲームで遊べます。

## 遊び方

1. ホストがトップページで「ゲームを作る」を押し、表示されたQRコードを参加者に見せる
2. 離れた場所から参加する人がいるときは、ホストが先にグループを作る
3. 参加者はスマホでQRコードを読み取り、名前と参加のしかたを選ぶ
4. ホストが「開始する」を押すと、全員に同時に数字が配られる
5. 当てた順に順位がつく。その場の人とオンラインの人を合わせたランキングがホスト画面に出る

### その場で参加

- スマホに自分の数字が大きく出るので、頭の上に掲げる
- 当たったかどうかは、まわりの人が判定する
- 当たったら「当たった」を押してゲームから抜ける

### 離れた場所から参加

- 同じグループの人の数字だけが見える。自分の数字は出ない
- 質問はグループごとのビデオ通話などで行う
- 自分の数字を予想して入力すると、当たったかどうかがわかる
- はずれると、30秒間は次の予想ができない

### ルール

- 数字は1〜100で、重複はありません
- 参加は開始前だけ受け付けます
- 1人だけのグループがあると開始できません

## 仕組み

- 画面は静的なWebアプリ（Vite＋TypeScript）で、GitHub Pagesで配信します
- 同期と認証には Firebase の Realtime Database と匿名認証を使います。参加者のログインは不要です
- オンライン参加者が自分の数字を読めないこと、当たり判定、はずれたあとの待ち時間は、すべて `database.rules.json` のセキュリティルールで強制しています。判定用のサーバーは使いません
- 保存するのは表示名、数字、当てた時刻だけです。ホストが「このゲームを片付ける」を押すと消えます

## 自分で立ち上げる

### 1. Firebase の準備

1. [Firebase コンソール](https://console.firebase.google.com/)でプロジェクトを作る（無料の Spark プランで動きます）
2. 「Authentication」→「ログイン方法」で「匿名」を有効にする
3. 「Realtime Database」でデータベースを作る
4. 「プロジェクトの設定」→「マイアプリ」でウェブアプリを追加し、設定値を控える
5. セキュリティルールを反映する

```bash
npx firebase login
```

```bash
npx firebase use --add
```

```bash
npm run deploy:rules
```

### 2. GitHub Pages で公開する

1. リポジトリの「Settings」→「Pages」で、Source を「GitHub Actions」にする
2. 「Settings」→「Secrets and variables」→「Actions」の「Variables」に、控えた設定値を登録する
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_DATABASE_URL`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_APP_ID`
3. `main` に push すると、テストのあとに自動で公開されます

Firebase のウェブ用の設定値は、ブラウザに渡る公開情報です。データの守りはセキュリティルールが担います。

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

## ライセンス

MIT
