// Runs before first paint so the page never flashes the wrong sky.
(function () {
  var saved = null;
  try { saved = localStorage.getItem('sky'); } catch (e) { /* storage blocked */ }
  var night = saved ? saved === 'night' : matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = night ? 'night' : 'day';
})();
