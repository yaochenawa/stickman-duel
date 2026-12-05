const http = require('http');
const paths = ['/', '/css/style.css', '/js/main.js', '/js/weapons.js', '/node_modules/three/build/three.module.js'];
let done = 0;
paths.forEach(p => {
  http.get('http://localhost:8080' + p, r => {
    console.log(r.statusCode, p);
    if (++done === paths.length) process.exit(0);
  }).on('error', e => { console.log('ERR', p, e.message); if (++done === paths.length) process.exit(0); });
});
