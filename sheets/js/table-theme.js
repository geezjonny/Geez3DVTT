// The character pages wear whatever theme the GM picked for the 3D table (geez3d/theme, see ../js/vtt/themes.js).
(() => {
  const URL_ = 'https://geezsheets-default-rtdb.firebaseio.com/geez3d/theme.json';
  const wear = (theme) => {
    const skin = String(theme || '').endsWith('pixel') ? 'pixel' : 'dark';   // no theme saved means 3D Dark
    document.documentElement.dataset.skin = skin;
    try { localStorage.setItem('table-skin', skin); } catch { /* private mode */ }
  };
  let last = null; try { last = localStorage.getItem('table-skin'); } catch { /* private mode */ }
  wear(last);   // no flash while the table answers
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'css/table-theme.css';
  // added after the page's own styles so it wins ties
  addEventListener('DOMContentLoaded', () => document.head.append(css));
  new EventSource(URL_).addEventListener('put', (e) => wear(JSON.parse(e.data)?.data));
})();
