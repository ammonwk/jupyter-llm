// Runs before first paint so the page never flashes the wrong sky.
(function () {
  var saved = new URLSearchParams(location.search).get('theme'); // From the page around it, when it's a figure.
  try { saved = saved || localStorage.getItem('sky'); } catch (e) { /* storage blocked */ }
  var night = saved ? saved === 'night' : matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = night ? 'night' : 'day';
  if (new URLSearchParams(location.search).has('embed')) document.documentElement.classList.add('embedded');
})();
