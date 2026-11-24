// Applies the saved theme before first paint (kept in a file so the Content-Security-Policy can block inline scripts).
try {
  var t = localStorage.getItem('tv-theme') || 'dark';
  document.documentElement.classList.toggle('dark', t === 'dark');
} catch (e) { document.documentElement.classList.add('dark'); }
