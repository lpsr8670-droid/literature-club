// Presence, progress and error reporting for the shared game dashboard (same Worker as Andy & Leyley).
(function () {
  var GAME = 'ddlc';
  var API = location.hostname.indexOf('workers.dev') !== -1
    ? location.origin
    : 'https://andyleyley-api.nag1batorpom.workers.dev';
  var CID_KEY = 'DDLC_CLIENT_ID';
  var clientId = '';
  try { clientId = localStorage.getItem(CID_KEY) || ''; } catch (e) {}
  function setClientId(id) { clientId = id; try { localStorage.setItem(CID_KEY, id); } catch (e) {} }

  function log(type, details) {
    try {
      fetch(API + '/api/log', {
        method: 'POST', mode: 'cors', keepalive: true,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ game: GAME, type: String(type || 'action'), details: String(details || '').slice(0, 1900), clientId: clientId })
      }).then(function (r) { return r.json(); })
        .then(function (d) { if (d && d.clientId && d.clientId !== clientId) setClientId(d.clientId); })
        .catch(function () {});
    } catch (e) {}
  }
  function ping() {
    fetch(API + '/api/ping?game=' + GAME + '&clientId=' + encodeURIComponent(clientId), { mode: 'cors' })
      .then(function (r) { return r.json(); })
      .then(function (d) { if (d && d.clientId && d.clientId !== clientId) setClientId(d.clientId); })
      .catch(function () {});
  }
  ping();
  setInterval(ping, 30000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) ping(); });
  window.addEventListener('pageshow', ping);
  window.addEventListener('focus', ping);

  var seen = {}, sent = 0;
  function report(msg) {
    msg = String(msg || '').slice(0, 1900);
    if (!msg || seen[msg] || sent >= 30) return;
    if (/play\(\) (failed because the user didn't interact|can only be initiated)|not allowed to start|The operation was aborted|FetchEvent|^Promise: Load failed$/i.test(msg)) return;
    seen[msg] = 1; sent++;
    log('error', msg);
  }
  window.addEventListener('error', function (e) {
    if (e.target && e.target !== window && e.target.tagName) {
      report('Resource: <' + e.target.tagName.toLowerCase() + '> ' + (e.target.src || e.target.href || ''));
      return;
    }
    var err = e.error && e.error.stack ? e.error.stack : (e.message || 'Error');
    report('JS: ' + err + ' @ ' + (e.filename || '?') + ':' + (e.lineno || 0) + ':' + (e.colno || 0));
  }, true);
  window.addEventListener('unhandledrejection', function (e) {
    var r = e.reason;
    report('Promise: ' + (r && r.stack ? r.stack : (r && r.message ? r.message : String(r))));
  });
  var ce = console.error;
  console.error = function () {
    try {
      report('console.error: ' + Array.prototype.map.call(arguments, function (a) {
        return a && a.stack ? a.stack : (typeof a === 'object' ? JSON.stringify(a) : String(a));
      }).join(' '));
    } catch (x) {}
    return ce.apply(console, arguments);
  };

  function pageInfo() {
    var nav = performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null;
    var ms = nav && nav.duration ? Math.round(nav.duration) : 0;
    return 'loaded in ' + (ms / 1000).toFixed(1) + 's online=' + navigator.onLine +
      ' lang=' + (navigator.language || '?') + ' screen=' + screen.width + 'x' + screen.height;
  }
  window.addEventListener('load', function () {
    setTimeout(function () { log('loaded', pageInfo()); }, 600);
  });

  function leave() {
    if (!clientId) return;
    try {
      var body = JSON.stringify({ clientId: clientId, game: GAME });
      if (navigator.sendBeacon) {
        navigator.sendBeacon(API + '/api/disconnect', new Blob([body], { type: 'application/json' }));
      } else {
        fetch(API + '/api/disconnect', {
          method: 'POST', mode: 'cors', keepalive: true,
          headers: { 'Content-Type': 'application/json' }, body: body
        }).catch(function () {});
      }
    } catch (e) {}
  }
  window.addEventListener('pagehide', leave);
  window.addEventListener('beforeunload', leave);

  window.ddlcTrack = function (type, details) { log(type, details); };
})();
