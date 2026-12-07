// Builds dist/index.html (app inlined) plus local React vendor files. No CDN.
import { transformSync } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';

const src = readFileSync('src/main.jsx', 'utf8');
const { code } = transformSync(src, {
  loader: 'jsx', jsxFactory: 'React.createElement', jsxFragment: 'React.Fragment',
  target: 'es2018', charset: 'utf8',
});
if (code.includes('</script')) throw new Error('App code contains a closing script tag');
const html = readFileSync('src/template.html', 'utf8').replace('/*APP*/', () => code.trim());
mkdirSync('dist/vendor', { recursive: true });
writeFileSync('dist/index.html', html);
copyFileSync('node_modules/react/umd/react.production.min.js', 'dist/vendor/react-18.3.1.production.min.js');
copyFileSync('node_modules/react-dom/umd/react-dom.production.min.js', 'dist/vendor/react-dom-18.3.1.production.min.js');
console.log('Built dist/index.html', html.length, 'bytes');
