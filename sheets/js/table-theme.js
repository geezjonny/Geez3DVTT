// The character pages wear the 3D table's window colours (body[data-skin] in ../js/vtt/vtt.css).
(() => {
  document.documentElement.dataset.skin = 'dark';
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'css/table-theme.css';
  // added after the page's own styles so it wins ties
  addEventListener('DOMContentLoaded', () => document.head.append(css));
})();
