# aws-playground

会社での AWS 利用を想定した練習用リポジトリです。  
プロダクトレベルでセキュリティ・運用を考慮した構成案をドキュメント化しています。

## ドキュメント

- **[docs/architecture/](docs/architecture/)** … アーキテクチャ・ネットワーク・運用・IaC 構成の設計案
  - 概要・システム構成図
  - ネットワーク・セキュリティ設計
  - 運用・監視・CI/CD・バックアップ
  - CDK / Terraform のディレクトリ・スタック構成

## 前提

- AWS アカウントで SSO または IAM で認証済み
- 環境は dev / staging / prod の論理分離（1 アカウントでも可）

## サンプルアプリ（CDK）とデプロイ

- **[infra/cdk/](infra/cdk/)** … 例 1〜16 を CDK で定義。1 回のデプロイで「例番号 × 環境」を 1 スタックとしてデプロイする。
- **[docs/examples/](docs/examples/)** … 各例の説明と使う AWS スタック一覧。

### ローカルでデプロイ

```bash
cd infra/cdk && npm install
npx cdk deploy --all -c example=1 -c environment=dev --require-approval never
```

### GitHub Actions で手動デプロイ

1. リポジトリの **Actions** → **Deploy Example (CDK)** を選択
2. **Run workflow** で **Example number**（1〜16）と **Environment**（dev / staging / prod）を選択して実行

GitHub の **Settings → Secrets and variables → Actions** に以下を設定してください。

- `AWS_ACCESS_KEY_ID`
- `AWS_SECRET_ACCESS_KEY`
- `AWS_REGION`（任意。未設定時は ap-northeast-1）
- `AWS_ACCOUNT_ID`（任意。CDK のデプロイ先）

詳細は [infra/cdk/README.md](infra/cdk/README.md) を参照。

## 次のステップ

1. 上記で例 1 などをデプロイして動作を確認する。
2. [docs/architecture/](docs/architecture/) を参照し、本番寄りの構成（VPC・監視など）を追加する。
