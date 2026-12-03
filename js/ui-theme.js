/**
 * ui-theme.js — 従業員画面のライト／ダーク切り替え
 *
 * 初めて開いたときは端末の設定（prefers-color-scheme）に合わせ、ボタンで選んだらその端末に覚える。
 * <html data-theme="dark|light"> を付けるだけで、見た目は css/ui-glass.css が受け持つ（従業員画面だけに効く）。
 * 画面がちらつかないよう <head> で読み込み、読み込んだ時点ですぐ付ける。
 */
(function () {
  'use strict';

  const KEY = 'ui_theme';
  const media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function saved() {
    try { const v = localStorage.getItem(KEY); return v === 'dark' || v === 'light' ? v : null; } catch (e) { return null; }
  }
  function current() {
    return saved() || (media && media.matches ? 'dark' : 'light');
  }
  function apply(theme) {
    document.documentElement.dataset.theme = theme;
    const btn = document.getElementById('theme-toggle');
    if (!btn) return;
    const dark = theme === 'dark';
    btn.setAttribute('aria-pressed', dark ? 'true' : 'false');
    btn.setAttribute('aria-label', dark ? 'ライトテーマに切り替える' : 'ダークテーマに切り替える');
    btn.title = dark ? 'ライトテーマに切り替える' : 'ダークテーマに切り替える';
  }

  apply(current());

  // 自分で選んでいない間は、端末の設定が変わったら合わせる
  if (media) {
    const onChange = () => { if (!saved()) apply(current()); };
    if (media.addEventListener) media.addEventListener('change', onChange); else if (media.addListener) media.addListener(onChange);
  }

  function init() {
    apply(current());
    const btn = document.getElementById('theme-toggle');
    if (!btn || btn.dataset.uiBound) return;
    btn.dataset.uiBound = '1';
    btn.addEventListener('click', () => {
      const next = current() === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(KEY, next); } catch (e) { /* 覚えられなくても切り替えはする */ }
      apply(next);
    });
  }

  window.UITheme = { apply, current };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
