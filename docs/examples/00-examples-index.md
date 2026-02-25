# サンプルアプリ例 — 一覧と選び方

簡単なフロント中心のサイトから、分散処理が必要なアプリまで、段階的に学べる例の案です。  
難易度に応じて「何を学ぶか」と「主に使う AWS サービス」を整理しています。

---

## レベル感の目安

| レベル | 想定 | 主な学び |
|--------|------|----------|
| **L1** | ほぼフロントのみ、サーバーサイドほぼなし | ホスティング、CDN、HTTPS |
| **L2** | 軽いバックエンド・DB 1つ | API、DB、認証の基礎 |
| **L3** | 非同期・キュー・キャッシュ | イベント駆動、スケールの考え方 |
| **L4** | 分散・並列・バッチ | ジョブ分散、並列度、監視 |

---

## L1: ほぼフロントのサイト

### 1. 静的ランディングページ

- **内容**: 1 ページの紹介サイト（HTML/CSS/JS）。フォームは送信先なし、または Formspree 等の外部サービス。
- **学ぶこと**: S3 静的ホスティング、CloudFront、ACM（HTTPS）、パブリックアクセス禁止 + OAC。
- **インフラ**: S3 + CloudFront + Route53（任意）。

### 2. SPA（React / Vue 等）のプレースホルダーサイト

- **内容**: フレームワークでビルドした SPA。API はモック or 固定 JSON。
- **学ぶこと**: ビルド成果物の S3 配置、CloudFront のキャッシュと invalidation、環境変数（ビルド時注入）。
- **インフラ**: S3 + CloudFront。CI で `npm run build` → S3 アップロード → invalidation。

### 3. 画像・アセット配信サイト

- **内容**: 画像・フォント・PDF などを一覧表示してダウンロードできるだけのサイト。
- **学ぶこと**: S3 のライフサイクル、CloudFront のキャッシュポリシー、帯域とコストの感覚。
- **インフラ**: S3 + CloudFront。必要なら Lambda@Edge でヘッダー調整。

---

## L2: 軽いバックエンド・DB 1つ

### 4. お問い合わせフォーム + メール送信

- **内容**: フォーム送信 → API Gateway + Lambda で受け取り、SES でメール送信。DB はなし or 送信ログだけ DynamoDB。
- **学ぶこと**: API Gateway、Lambda、SES、CORS、簡単な IAM。
- **インフラ**: API Gateway + Lambda + SES（+ DynamoDB 任意）。

### 5. ToDo / メモアプリ（CRUD）

- **内容**: フロント（SPA） + REST API + DB 1つ。認証は API Key や簡易トークンで十分。
- **学ぶこと**: ALB or API Gateway、Lambda or コンテナ、RDS または DynamoDB、VPC と SG。
- **インフラ**: フロント（S3+CF）、API（Lambda+API GW または ECS+Fargate）、RDS or DynamoDB。

### 6. 認証付きダッシュボード（Cognito）

- **内容**: ログイン → ダッシュボード表示。Cognito User Pools でサインアップ/サインイン、API は Cognito の JWT 検証。
- **学ぶこと**: Cognito User Pools、JWT、API の認可、フロントの認証フロー。
- **インフラ**: Cognito + API Gateway（Lambda Authorizer） or ALB + アプリ。

### 7. ファイルアップロード（S3 プリ署名 URL）

- **内容**: フロントから直接 S3 にアップロード。バックエンドは「プリ署名 URL を発行する API」だけ。
- **学ぶこと**: S3 プリ署名 URL、CORS、バケットポリシーと IAM の最小権限。
- **インフラ**: API Gateway + Lambda（署名発行）、S3、CloudFront（配信用なら）。

---

## L3: 非同期・キュー・キャッシュ

### 8. メール送信キュー（SQS + Lambda）

- **内容**: フォーム送信 → API は SQS にメッセージを投げるだけ → 別 Lambda がキューを消費して SES で送信。
- **学ぶこと**: SQS、Lambda のイベントソース、リトライ、DLQ、非同期の責任分離。
- **インフラ**: API Gateway + Lambda（Producer）、SQS、Lambda（Consumer）、SES。

### 9. 画像リサイズパイプライン（S3 イベント → Lambda）

- **内容**: S3 に原画像を put → イベントで Lambda が起動 → リサイズして別プレフィックスに保存。フロントはリサイズ済み URL を表示。
- **学ぶこと**: S3 イベント通知、Lambda の同時実行、入出力バケットの分離、エラー時の SQS/DLQ。
- **インフラ**: S3（2 バケット or 2 プレフィックス）、Lambda、必要なら SQS。

### 10. キャッシュ付き API（API Gateway + ElastiCache）

- **内容**: 読取 API の前に Redis（ElastiCache）を参照。キャッシュヒットなら DB を見ない。
- **学ぶこと**: ElastiCache（Redis）、VPC 内配置、Lambda または ECS から接続、キャッシュ invalidation の考え方。
- **インフラ**: ALB or API GW、Lambda or ECS、RDS、ElastiCache。

### 11. サーバー送信イベント（SSE）で簡易リアルタイム

- **内容**: バックエンドが SSE でイベントをストリーム。フロントは EventSource で受信（例: 通知や簡易ダッシュボード更新）。
- **学ぶこと**: ALB/API Gateway の長時間接続、Lambda の制限との関係、コンテナで SSE を扱う場合の設計。
- **インフラ**: ECS Fargate + ALB または API Gateway（HTTP API） + Lambda（制限あり）。

---

## L4: 分散・並列・バッチ

### 12. 大量 CSV の集計バッチ（S3 + Lambda 並列）

- **内容**: S3 に置いた CSV を複数オブジェクトに分割し、Lambda を並列で起動して集計。結果を 1 箇所に集約（S3 や DynamoDB）。
- **学ぶこと**: ジョブの分割、Lambda 並列実行、制限（同時実行数）、集約と冪等性。
- **インフラ**: S3、Lambda、Step Functions または S3 イベント + 動的起動。

### 13. Step Functions によるワークフロー（承認付き）

- **内容**: 「申請 → 承認待ち → 承認/却下 → 通知」のようなフローを Step Functions で表現。Lambda や API で各ステップを実装。
- **学ぶこと**: Step Functions（標準/Express）、タスクと選択、エラーハンドリング、人間承認の統合。
- **インフラ**: Step Functions、Lambda、SNS/SES、DynamoDB（状態の永続化など）。

### 14. ECS バッチジョブ（並列タスク）

- **内容**: 重い計算や外部 API 呼び出しを、ECS のタスクとして複数並列実行。ジョブキュー（SQS）からメッセージを取って処理。
- **学ぶこと**: ECS タスク定義、Fargate スポット、SQS の可視性タイムアウト、スケールとコスト。
- **インフラ**: ECS（Fargate）、SQS、VPC、CloudWatch Logs。

### 15. イベント駆動のパイプライン（EventBridge + 複数 Lambda）

- **内容**: 注文や在庫変更などの「イベント」を EventBridge で配信。複数の Lambda が購読（在庫更新、メール送信、分析用 Kinesis 送信など）。
- **学ぶこと**: EventBridge、ルールとターゲット、イベントスキーマ、疎結合な構成。
- **インフラ**: EventBridge、Lambda、SQS、Kinesis（任意）。

### 16. ストリーム処理のイメージ（Kinesis Data Streams + Lambda）

- **内容**: クリックやログを Kinesis に送信し、Lambda でリアルタイム集計（カウント、ウィンドウ集計）。結果は DynamoDB や S3 に書き出し。
- **学ぶこと**: シャード、イテレータ、バッチサイズ、チェックポイント、オーバーシュート対策。
- **インフラ**: Kinesis Data Streams、Lambda（ストリームをトリガー）、DynamoDB/S3。

---

## 各例で使う AWS スタック一覧

各サンプルで利用する AWS サービスを、**スタック（使うものの一覧）** としてまとめています。  
（共通で使う IAM・CloudWatch 等は「その他」にまとめています。）

### 一覧表（例ごと・スタック）

| # | 例の名前 | 使う AWS スタック（サービス） |
|---|----------|-------------------------------|
| 1 | 静的ランディング | **S3**, **CloudFront**, **ACM**, Route53（任意）, IAM |
| 2 | SPA プレースホルダー | **S3**, **CloudFront**, ACM（任意）, IAM, （CI: CodeBuild / GitHub Actions 等） |
| 3 | 画像・アセット配信 | **S3**, **CloudFront**, Lambda@Edge（任意）, IAM |
| 4 | お問い合わせ + メール | **API Gateway**, **Lambda**, **SES**, DynamoDB（任意）, IAM, CloudWatch Logs |
| 5 | ToDo / メモ CRUD | **S3**, **CloudFront**, **API Gateway** または **ALB**, **Lambda** または **ECS (Fargate)**, **RDS** または **DynamoDB**, **VPC**, **ECR**（コンテナの場合）, IAM, CloudWatch Logs |
| 6 | Cognito ダッシュボード | **Cognito User Pools**, **API Gateway**（Lambda Authorizer）, **Lambda**, S3 + CloudFront（フロント）, IAM, CloudWatch Logs |
| 7 | S3 プリ署名アップロード | **API Gateway**, **Lambda**, **S3**, CloudFront（任意）, IAM |
| 8 | メール送信キュー | **API Gateway**, **Lambda**（2つ: Producer / Consumer）, **SQS**, **SES**, IAM, CloudWatch Logs |
| 9 | 画像リサイズパイプライン | **S3**（入力・出力）, **Lambda**, **SQS / DLQ**（任意）, IAM, CloudWatch Logs |
| 10 | キャッシュ付き API | **ALB** または **API Gateway**, **Lambda** または **ECS**, **RDS**, **ElastiCache (Redis)**, **VPC**, ECR（コンテナ時）, IAM, CloudWatch Logs |
| 11 | SSE リアルタイム | **ECS (Fargate)** + **ALB** または **API Gateway**（HTTP API）+ **Lambda**, **VPC**, ECR, IAM, CloudWatch Logs |
| 12 | CSV 集計バッチ | **S3**, **Lambda**, **Step Functions**（任意）, **DynamoDB** または S3（集計結果）, IAM, CloudWatch Logs |
| 13 | Step Functions ワークフロー | **Step Functions**, **Lambda**, **SNS** または **SES**, **DynamoDB**（任意）, API Gateway（承認コールバック用・任意）, IAM, CloudWatch Logs |
| 14 | ECS バッチジョブ | **ECS (Fargate)**, **SQS**, **VPC**, **ECR**, IAM, **CloudWatch Logs** |
| 15 | EventBridge パイプライン | **EventBridge**, **Lambda**（複数）, **SQS**（任意）, **Kinesis**（任意）, IAM, CloudWatch Logs |
| 16 | Kinesis ストリーム処理 | **Kinesis Data Streams**, **Lambda**, **DynamoDB** または **S3**（出力）, IAM, CloudWatch Logs |

### スタックの内訳（サービス別・役割）

よく出てくるサービスを「何に使うか」で整理しました。各例ではこの中から必要なものだけを組み合わせます。

| サービス | 主な役割 | 主に使う例 |
|----------|----------|------------|
| **S3** | 静的ファイル・オブジェクト保存、イベント通知 | 1, 2, 3, 7, 9, 12, 16 |
| **CloudFront** | CDN・HTTPS・キャッシュ、オリジンは S3 や ALB | 1, 2, 3, 5, 6, 7 |
| **ACM** | TLS 証明書（HTTPS） | 1, 2 |
| **Route53** | DNS | 1（任意） |
| **API Gateway** | HTTP API・認可（Lambda Authorizer） | 4, 5, 6, 7, 8, 10, 11, 13 |
| **Lambda** | サーバーレス関数（API・キュー消費・イベント処理） | 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 16 |
| **SES** | メール送信 | 4, 8, 13 |
| **DynamoDB** | NoSQL DB（キーバリュー・ログ・集計結果） | 4, 5, 12, 13, 16 |
| **Cognito User Pools** | ユーザー認証・JWT 発行 | 6 |
| **ALB** | HTTP(S) のロードバランサー、コンテナや EC2 の前段 | 5, 10, 11 |
| **ECS (Fargate)** | コンテナの実行（常時 or バッチ） | 5, 10, 11, 14 |
| **ECR** | コンテナイメージの保存 | 5, 10, 11, 14 |
| **RDS** | リレーショナル DB | 5, 10 |
| **VPC** | ネットワーク分離・サブネット・SG | 5, 10, 11, 14 |
| **SQS** | キュー・非同期・DLQ | 8, 9, 14, 15 |
| **ElastiCache** | Redis（キャッシュ） | 10 |
| **Step Functions** | ワークフロー・オーケストレーション | 12, 13 |
| **EventBridge** | イベントバス・ルールとターゲット | 15 |
| **Kinesis Data Streams** | ストリームデータの取り込み・配信 | 15, 16 |
| **SNS** | 通知・Pub/Sub | 13 |
| **CloudWatch Logs** | ログ集約 | 4〜16 の多く |
| **IAM** | 権限（ロール・ポリシー） | 全例 |

### 最小構成 vs プロダクト寄り構成

- **最小構成**: 表の「使う AWS スタック」だけで動かす。VPC は Lambda なら不要な例も多い。
- **プロダクト寄り**: [docs/architecture/01-overview.md](../architecture/01-overview.md) に合わせて、**VPC・環境分離・CloudWatch アラーム・WAF** などを追加すると、本番に近いスタックになります。

---

## 一覧表（難易度・サービス・テーマ）

| # | 例の名前 | レベル | 主な AWS サービス | テーマ |
|---|----------|--------|-------------------|--------|
| 1 | 静的ランディング | L1 | S3, CloudFront, ACM | ホスティング・HTTPS |
| 2 | SPA プレースホルダー | L1 | S3, CloudFront | ビルド・デプロイ・キャッシュ |
| 3 | 画像・アセット配信 | L1 | S3, CloudFront | キャッシュ・ライフサイクル |
| 4 | お問い合わせ + メール | L2 | API GW, Lambda, SES | API・メール |
| 5 | ToDo / メモ CRUD | L2 | API GW or ALB, Lambda or ECS, RDS/DynamoDB | API・DB・VPC |
| 6 | Cognito ダッシュボード | L2 | Cognito, API GW, Lambda | 認証・認可 |
| 7 | S3 プリ署名アップロード | L2 | API GW, Lambda, S3 | 署名・CORS・IAM |
| 8 | メール送信キュー | L3 | SQS, Lambda, SES | キュー・非同期 |
| 9 | 画像リサイズパイプライン | L3 | S3, Lambda | イベント駆動・並列 |
| 10 | キャッシュ付き API | L3 | ElastiCache, RDS, ALB/ECS | キャッシュ・レイテンシ |
| 11 | SSE リアルタイム | L3 | ECS/ALB or API GW | 長時間接続 |
| 12 | CSV 集計バッチ | L4 | S3, Lambda, Step Functions | 並列・集約 |
| 13 | Step Functions ワークフロー | L4 | Step Functions, Lambda | オーケストレーション |
| 14 | ECS バッチジョブ | L4 | ECS, SQS | コンテナ・キュー |
| 15 | EventBridge パイプライン | L4 | EventBridge, Lambda | イベント駆動 |
| 16 | Kinesis ストリーム処理 | L4 | Kinesis, Lambda | ストリーム・リアルタイム |

---

## 進め方の提案

1. **まず L1**  
   1 → 2 の順で、S3 + CloudFront と CI でのデプロイに慣れる。
2. **次に L2**  
   4 または 5 で「API + DB」を一通り作り、6 で認証を追加。7 で S3 と IAM を深める。
3. **L3 で非同期とキャッシュ**  
   8（SQS）→ 9（S3 イベント）→ 10（ElastiCache）の順がおすすめ。
4. **L4 で分散・バッチ**  
   12（Lambda 並列）→ 13（Step Functions）→ 14 or 15 or 16 のうち興味のあるもの。

各例は、`docs/architecture` の構成（VPC、環境分離、IaC）に沿って `infra/` と `services/` を分けておくと、プロダクトレベルに近い形で練習できます。  
必要なら、各例ごとに「目的・構成図・デプロイ手順」を別ファイル（例: `01-static-landing.md`）として追加していくとよいです。
