-- Ép PostgREST (API REST) nạp lại schema sau khi thêm/sửa RPC hoặc migration.
-- Không chạy dòng này trong terminal zsh — dùng SQL Editor trên Supabase hoặc: npm run supabase:reload-pgrst
NOTIFY pgrst, 'reload schema';
