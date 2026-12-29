# Audicle Database Schema

Supabase を使用した共有データベース設計

## 接続情報

サーバーサイド専用（全 `public` テーブルで RLS 有効、NextAuth 認証済みの API Route から `service_role` でアクセス）:

- URL: `SUPABASE_URL`（または `NEXT_PUBLIC_SUPABASE_URL`）
- Service Role Key: `SUPABASE_SERVICE_ROLE_KEY`（サーバー専用・クライアントへ公開しないこと）

## テーブル

後続タスクで段階的に追加:

- タスク 2: `user_settings`
- タスク 2.5: `playlists`, `bookmarks`, `playlist_items`
- タスク 5.2: `cache_metadata`
- タスク 5.4: `article_stats`

## マイグレーション

`migrations/` ディレクトリに SQL ファイルを配置
