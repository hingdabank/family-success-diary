-- ============================================================================
-- 家庭共享「成功日记」（大大、小小、九九）Supabase 一键初始化脚本
-- 使用方法：
--   1. 在下方第 17 行把默认家庭暗号 '2026' 改成你们自定义的 4~8 位暗号
--   2. 复制本文件全部内容，粘贴到 Supabase 控制台 -> SQL Editor -> Run
-- ============================================================================

-- 1. 启用加密扩展（用于家庭暗号 PIN 码的哈希存储）
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- 2. 创建私有配置表（保存加密后的家庭暗号）
CREATE TABLE IF NOT EXISTS public.app_config (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 设置默认家庭暗号（⚠️ 执行前请将下方占位符改为你们一家人的专属暗号）
INSERT INTO public.app_config (key, value)
VALUES ('pin_hash', extensions.crypt('CHANGE_ME_PIN', extensions.gen_salt('bf')))
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now();

-- 3. 创建成功日记主表
CREATE TABLE IF NOT EXISTS public.entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author TEXT NOT NULL CHECK (author IN ('dada', 'xiaoxiao', 'jiujiu')),
  content TEXT NOT NULL CHECK (char_length(trim(content)) > 0),
  tags TEXT[] NOT NULL DEFAULT '{}',
  entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
  reactions JSONB NOT NULL DEFAULT '{"clap": 0, "hug": 0, "creative": 0}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_entries_date_created
  ON public.entries (entry_date DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_entries_author_date
  ON public.entries (author, entry_date DESC);

-- 4. 创建家庭成员固定提示标签表（多端自动同步）
CREATE TABLE IF NOT EXISTS public.family_tags (
  member TEXT PRIMARY KEY CHECK (member IN ('dada', 'xiaoxiao', 'jiujiu')),
  tags TEXT[] NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.family_tags (member, tags) VALUES
  ('dada',     ARRAY['#百年体魄', '#复利引擎', '#家庭港湾', '#内心秩序', '#今日随喜']),
  ('xiaoxiao', ARRAY['#悦己时光', '#情绪稳压器', '#职场高光', '#温柔陪伴', '#生活小确幸']),
  ('jiujiu',   ARRAY['#情绪小管家', '#习惯小达人', '#专注小能手', '#小小艺术家', '#温暖小太阳'])
ON CONFLICT (member) DO NOTHING;

-- 5. 开启 RLS 并锁死所有表的直接访问（拒绝 anon 直接读写表）
ALTER TABLE public.app_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_tags ENABLE ROW LEVEL SECURITY;

-- 不创建任何 anon SELECT/INSERT/UPDATE/DELETE 策略，确保外人即使拿到 anon key 也无法直连查表

-- 6. 内部 PIN 校验辅助函数（不直接暴露给前端）
CREATE OR REPLACE FUNCTION public._assert_valid_pin(p_pin TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_hash TEXT;
BEGIN
  IF p_pin IS NULL OR length(trim(p_pin)) = 0 THEN
    RAISE EXCEPTION 'INVALID_PIN';
  END IF;

  SELECT value INTO v_hash
  FROM public.app_config
  WHERE key = 'pin_hash';

  IF v_hash IS NULL OR extensions.crypt(p_pin, v_hash) <> v_hash THEN
    RAISE EXCEPTION 'INVALID_PIN';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public._assert_valid_pin(TEXT) FROM PUBLIC;

-- 7. RPC: 验证家庭暗号
CREATE OR REPLACE FUNCTION public.verify_pin(p_pin TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_hash TEXT;
BEGIN
  IF p_pin IS NULL OR length(trim(p_pin)) = 0 THEN
    RETURN FALSE;
  END IF;

  SELECT value INTO v_hash
  FROM public.app_config
  WHERE key = 'pin_hash';

  RETURN v_hash IS NOT NULL AND extensions.crypt(p_pin, v_hash) = v_hash;
END;
$$;

-- 8. RPC: 获取全量初始化数据（日记 + 成员固定标签）
CREATE OR REPLACE FUNCTION public.get_initial_data(p_pin TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_entries JSONB;
  v_tags JSONB;
BEGIN
  PERFORM public._assert_valid_pin(p_pin);

  SELECT COALESCE(
    jsonb_agg(to_jsonb(e) ORDER BY e.entry_date DESC, e.created_at DESC),
    '[]'::jsonb
  )
  INTO v_entries
  FROM public.entries e;

  SELECT COALESCE(
    jsonb_object_agg(ft.member, to_jsonb(ft.tags)),
    '{}'::jsonb
  )
  INTO v_tags
  FROM public.family_tags ft;

  RETURN jsonb_build_object(
    'entries', v_entries,
    'family_tags', v_tags
  );
END;
$$;

-- 9. RPC: 批量发布成功日记（支持多行拆分一次提交）
CREATE OR REPLACE FUNCTION public.create_entries(
  p_pin TEXT,
  p_author TEXT,
  p_entry_date DATE,
  p_items JSONB
)
RETURNS SETOF public.entries
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  PERFORM public._assert_valid_pin(p_pin);

  IF p_author NOT IN ('dada', 'xiaoxiao', 'jiujiu') THEN
    RAISE EXCEPTION 'INVALID_AUTHOR';
  END IF;

  RETURN QUERY
  INSERT INTO public.entries (author, content, tags, entry_date)
  SELECT
    p_author,
    trim(item->>'content'),
    COALESCE(
      ARRAY(SELECT jsonb_array_elements_text(item->'tags')),
      '{}'::text[]
    ),
    COALESCE(p_entry_date, CURRENT_DATE)
  FROM jsonb_array_elements(p_items) AS item
  WHERE char_length(trim(COALESCE(item->>'content', ''))) > 0
  RETURNING *;
END;
$$;

-- 10. RPC: 编辑单条日记
CREATE OR REPLACE FUNCTION public.update_entry(
  p_pin TEXT,
  p_id UUID,
  p_content TEXT,
  p_tags TEXT[],
  p_entry_date DATE
)
RETURNS public.entries
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_row public.entries;
BEGIN
  PERFORM public._assert_valid_pin(p_pin);

  UPDATE public.entries
  SET
    content = trim(p_content),
    tags = COALESCE(p_tags, '{}'::text[]),
    entry_date = COALESCE(p_entry_date, entry_date),
    updated_at = now()
  WHERE id = p_id
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ENTRY_NOT_FOUND';
  END IF;

  RETURN v_row;
END;
$$;

-- 11. RPC: 删除单条日记
CREATE OR REPLACE FUNCTION public.delete_entry(
  p_pin TEXT,
  p_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  PERFORM public._assert_valid_pin(p_pin);

  DELETE FROM public.entries WHERE id = p_id;
  RETURN FOUND;
END;
$$;

-- 12. RPC: 夸夸印章原子自增（+1，防并发覆盖）
CREATE OR REPLACE FUNCTION public.increment_reaction(
  p_pin TEXT,
  p_id UUID,
  p_reaction TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_reactions JSONB;
BEGIN
  PERFORM public._assert_valid_pin(p_pin);

  IF p_reaction NOT IN ('clap', 'hug', 'creative') THEN
    RAISE EXCEPTION 'INVALID_REACTION';
  END IF;

  UPDATE public.entries
  SET
    reactions = jsonb_set(
      COALESCE(reactions, '{"clap":0,"hug":0,"creative":0}'::jsonb),
      ARRAY[p_reaction],
      to_jsonb(COALESCE((reactions->>p_reaction)::int, 0) + 1),
      true
    ),
    updated_at = now()
  WHERE id = p_id
  RETURNING reactions INTO v_reactions;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ENTRY_NOT_FOUND';
  END IF;

  RETURN v_reactions;
END;
$$;

-- 13. RPC: 保存成员的固定提示标签
CREATE OR REPLACE FUNCTION public.save_member_tags(
  p_pin TEXT,
  p_member TEXT,
  p_tags TEXT[]
)
RETURNS TEXT[]
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_tags TEXT[];
BEGIN
  PERFORM public._assert_valid_pin(p_pin);

  IF p_member NOT IN ('dada', 'xiaoxiao', 'jiujiu') THEN
    RAISE EXCEPTION 'INVALID_MEMBER';
  END IF;

  INSERT INTO public.family_tags (member, tags, updated_at)
  VALUES (p_member, COALESCE(p_tags, '{}'::text[]), now())
  ON CONFLICT (member)
  DO UPDATE SET tags = EXCLUDED.tags, updated_at = now()
  RETURNING tags INTO v_tags;

  RETURN v_tags;
END;
$$;

-- 14. 授权 anon / authenticated 仅可调用上述白名单 RPC 函数
GRANT EXECUTE ON FUNCTION public.verify_pin(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_initial_data(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_entries(TEXT, TEXT, DATE, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_entry(TEXT, UUID, TEXT, TEXT[], DATE) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_entry(TEXT, UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_reaction(TEXT, UUID, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_member_tags(TEXT, TEXT, TEXT[]) TO anon, authenticated;

-- ============================================================================
-- 日后如需修改家庭暗号，只需在 SQL Editor 运行下面这句（取消注释并替换新暗号）：
-- UPDATE public.app_config
-- SET value = extensions.crypt('你的新暗号', extensions.gen_salt('bf')), updated_at = now()
-- WHERE key = 'pin_hash';
-- ============================================================================
