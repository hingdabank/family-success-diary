/**
 * 家庭共享「成功日记」配置文件
 *
 * 使用说明：
 * 1. 如果留空（""），应用将自动运行在【本地演示模式】（数据保存在浏览器 localStorage，内置示例数据，可直接预览体验）。
 * 2. 当前已连接 Supabase 云端项目，打开页面输入家庭暗号即可全家多端实时同步。
 */
window.FAMILY_DIARY_CONFIG = {
  SUPABASE_URL: "https://slzmcqcukmeazidwlrut.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_bifyc9PBkOKQC23UGHfMew_85hkk36y",
  // 家庭名称（显示在标题与导出文件头）
  FAMILY_TITLE: "大大、小小、九九的成功日记",
  // 本地演示模式下的默认暗号（云端模式下无效，真实暗号仅加密保存在数据库中）
  DEMO_PIN: "demo"
};
