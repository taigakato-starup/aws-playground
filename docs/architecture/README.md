# アーキテクチャドキュメント

会社での AWS 利用を想定した、プロダクトレベル・セキュリティ・運用を考慮した構成案です。

## ドキュメント一覧

| ドキュメント | 内容 |
|--------------|------|
| [00-infrastructure-fundamentals.md](./00-infrastructure-fundamentals.md) | **初学者向け** インフラの本質と思想（なぜ環境を分けるか、ネットワーク・セキュリティ・IaC・運用の考え方） |
| [01-overview.md](./01-overview.md) | 全体方針、アカウント/環境、システム構成図、セキュリティ・運用の要点 |
| [02-network-security.md](./02-network-security.md) | VPC・サブネット・SG・IAM・暗号化の具体設計 |
| [03-operations.md](./03-operations.md) | ログ、監視、アラーム、バックアップ、CI/CD、Runbook、コスト |
| [04-iac-structure.md](./04-iac-structure.md) | CDK / Terraform のリポジトリ・スタック構成案 |

## 使い方

1. **初学者**: まず [00-infrastructure-fundamentals.md](./00-infrastructure-fundamentals.md) でインフラの「なぜ」と思想を理解する。
2. [01-overview.md](./01-overview.md) で AWS 構成の全体像を把握する。
3. ネットワークとセキュリティを固めるなら [02-network-security.md](./02-network-security.md)。
4. 運用・監視・CI/CD を決めるなら [03-operations.md](./03-operations.md)。
5. 実装に進むときは [04-iac-structure.md](./04-iac-structure.md) のディレクトリ案に沿って IaC を書く。
