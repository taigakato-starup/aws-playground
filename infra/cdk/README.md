# AWS Playground — CDK

例 1〜16 のスタックを CDK で定義しています。  
1 回のデプロイで **1 つの例 × 1 つの環境** をデプロイします。

## 前提

- Node.js 20+
- AWS CLI 設定済み（`aws sts get-caller-identity` が通ること）

## 初回のみ: cdk bootstrap を実行

**GitHub Actions でデプロイする前に、そのアカウント・リージョンで 1 回だけ `cdk bootstrap` を実行してください。**  
bootstrap は IAM ロールや S3 バケットを作るため、**管理者権限（または CDK の bootstrap 用権限）がある認証情報**で実行する必要があります。CI 用の制限付きユーザーでは通常実行できません。

```bash
cd infra/cdk
npm install

# デプロイ先のアカウント ID とリージョンを指定（例: アカウント 889168907796、東京）
npx cdk bootstrap aws://889168907796/ap-northeast-1
```

- **アカウント ID**: `aws sts get-caller-identity --query Account --output text` で確認
- **リージョン**: GitHub の `AWS_REGION` と同じにすること（例: ap-northeast-1）

bootstrap 済みなら「Environment *** has already been bootstrapped」と出て終了します。  
未実行のまま GitHub Actions でデプロイすると「SSM parameter ... not found. Has the environment been bootstrapped?」で失敗します。

## ローカルでデプロイ

```bash
cd infra/cdk
npm install
```

### 例を指定してデプロイ

```bash
# 例1（静的ランディング）を dev 環境にデプロイ
npx cdk deploy --all -c example=1 -c environment=dev --require-approval never

# 例5（ToDo CRUD）を dev にデプロイ
npx cdk deploy --all -c example=5 -c environment=dev --require-approval never
```

- **example**: 1〜16
- **environment**: dev / staging / prod

## GitHub Actions で手動デプロイ

1. リポジトリの **Actions** タブを開く
2. **Deploy Example (CDK)** ワークフローを選ぶ
3. **Run workflow** をクリック
4. **Example number** と **Environment** を選んで **Run workflow** 実行

### 必要な GitHub シークレット

| シークレット | 説明 |
|--------------|------|
| `AWS_ACCESS_KEY_ID` | IAM のアクセスキー |
| `AWS_SECRET_ACCESS_KEY` | IAM のシークレットキー |
| `AWS_REGION` | リージョン（例: ap-northeast-1）。未設定時は ap-northeast-1 |
| `AWS_ACCOUNT_ID` | デプロイ先アカウント ID（CDK 用） |

OIDC で Assume Role する場合は、ワークフロー内の「Configure AWS credentials」を OIDC 用に差し替え、`AWS_ROLE_ARN_TO_ASSUME` を設定してください。

### 初回前に bootstrap を忘れずに

上記「初回のみ: cdk bootstrap」を、**GitHub Actions で使うのと同じアカウント・リージョン**で実行してください。  
bootstrap 後は、CI 用ユーザー（制限付きポリシー）だけでデプロイできます。

### CI 用 IAM ユーザーに必要な権限

`ssm:GetParameter` が無いと **AccessDeniedException (cdk-bootstrap/hnb659fds/version)** でデプロイに失敗します。  
CI 用ユーザーには [docs/iam-policy-for-ci.md](../../docs/iam-policy-for-ci.md) のポリシー例（SSM 含む）を付与してください。

## スタック一覧

| example | スタック概要 |
|---------|----------------|
| 1 | 静的ランディング（S3 + CloudFront） |
| 2 | SPA（S3 + CloudFront） |
| 3 | 画像・アセット配信（S3 + CloudFront） |
| 4 | お問い合わせ + メール（API GW + Lambda + SES） |
| 5 | ToDo CRUD（API GW + Lambda + DynamoDB + S3+CF） |
| 6 | Cognito ダッシュボード |
| 7 | S3 プリ署名アップロード |
| 8 | メール送信キュー（SQS + Lambda） |
| 9 | 画像リサイズパイプライン（S3 イベント + Lambda） |
| 10 | キャッシュ付き API（ElastiCache + Lambda） |
| 11 | SSE 簡易リアルタイム |
| 12 | CSV 集計バッチ（Step Functions + Lambda） |
| 13 | Step Functions ワークフロー |
| 14 | ECS バッチジョブ（SQS） |
| 15 | EventBridge パイプライン |
| 16 | Kinesis ストリーム処理 |

詳細は [docs/examples/00-examples-index.md](../../docs/examples/00-examples-index.md) を参照してください。
