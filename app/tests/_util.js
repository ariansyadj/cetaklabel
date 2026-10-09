/* _util.js — assert minimal untuk test (tanpa dependensi). */
'use strict';
var jml = 0, gagal = 0;
function ok(cond, msg) {
  jml++;
  if (!cond) { gagal++; console.log('  FAIL: ' + msg); }
  else console.log('  ok: ' + msg);
}
function eq(a, b, msg) {
  var sa = (typeof a === 'string') ? a : JSON.stringify(a);
  var sb = (typeof b === 'string') ? b : JSON.stringify(b);
  ok(sa === sb, msg + (sa === sb ? '' : '\n    dapat : ' + JSON.stringify(sa) + '\n    harap : ' + JSON.stringify(sb)));
}
function selesai(nama) {
  console.log('\n' + nama + ': ' + (jml - gagal) + '/' + jml + ' lulus' + (gagal ? ' — ' + gagal + ' GAGAL' : ''));
  if (gagal) process.exitCode = 1;
}
module.exports = { ok: ok, eq: eq, selesai: selesai };
