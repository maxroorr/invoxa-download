/* toolbar of the INVOXA WhatsApp window; WhatsApp Web itself sits below it in its own isolated view */
const $ = id => document.getElementById(id); const N = window.native;
const T = {
  loading: ['Opening WhatsApp…', 'Please Wait A Moment.', ''],
  offline: ['WhatsApp Could Not Open', 'Check The Internet, Then Press Try Again.', 'bad'],
  qr: ['Scan The QR Code With Your Phone', 'First Time Only. Phone: WhatsApp → Linked Devices → Link A Device.', ''],
  pick: ['Choose The Customer', 'Click A Contact Or Chat. The Files Are Added By Themselves.', ''],
  ready: ['WhatsApp Is Connected', 'Your Chats And Contacts Are Below.', 'ok'],
  added: ['Files Added. Check, Then Press Send', 'Not There? Click The Message Box And Press Add Files.', 'ok']
};
N.onWaState(s => {
  const [a, b, c] = T[s.state] || T.loading; document.body.className = c; $('st').firstElementChild.textContent = a;
  $('st').lastElementChild.textContent = s.files && s.state !== 'qr' && s.state !== 'offline' ? `${b} (${s.files.length} ${s.files.length > 1 ? 'Files' : 'File'})` : b;
  $('retry').hidden = s.state !== 'offline'; $('add').hidden = !s.files || !['pick', 'added', 'ready'].includes(s.state); $('ext').hidden = !s.files;
  $('off').textContent = s.state === 'offline' ? 'No Connection To WhatsApp' : 'WhatsApp Is Loading…';
});
for (const [id, c] of [['retry', 'retry'], ['add', 'add'], ['ext', 'external'], ['close', 'close']]) $(id).onclick = () => N.waCmd(c);
N.waCmd('hello');
