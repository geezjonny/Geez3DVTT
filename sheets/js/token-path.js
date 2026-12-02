// Saved characters point at "tokens/<name>.png" (the old GeezSheets layout); the portraits live in this repo's token/.
addEventListener('error', (e) => {
  const img = e.target;
  if (img?.tagName === 'IMG' && img.src.includes('/sheets/tokens/')) img.src = img.src.replace('/sheets/tokens/', '/token/');
}, true);
